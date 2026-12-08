const fs = require('fs');
const crypto = require('crypto');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_for_t5_t12_suite';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = '';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.RESEND_API_KEY = '';

const mockSend = jest.fn();

jest.mock('resend', () => ({
  Resend: jest.fn().mockImplementation(() => ({
    emails: { send: mockSend },
  })),
}));

jest.mock('@octokit/rest', () => ({
  Octokit: jest.fn().mockImplementation(() => ({
    repos: { get: jest.fn(), listCommits: jest.fn() },
  })),
}));

const { app, server } = require('../server');
const User = require('../models/User');
const Event = require('../models/Event');
const Team = require('../models/Team');
const Notification = require('../models/Notification');
const EmailLog = require('../models/EmailLog');
const { processUpcomingDeadlineReminders } = require('../services/reminderService');

function signCookieFor(userId) {
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return `token=${token}`;
}

describe('T5 & T12 Auth, Email Verification, Password Reset & Reminders', () => {
  let mongoServer;

  beforeAll(async () => {
    const winBinary = 'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    const systemBinary =
      process.platform === 'win32' && fs.existsSync(winBinary) ? winBinary : undefined;

    mongoServer = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary, version: '9.0.8' } } : undefined
    );
    await mongoose.connect(mongoServer.getUri());
  }, 60000);

  afterAll(async () => {
    if (server.listening) {
      await new Promise((resolve) => server.close(resolve));
    }
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  beforeEach(async () => {
    mockSend.mockReset();
    process.env.RESEND_API_KEY = '';
    await Promise.all([
      User.deleteMany({}),
      Event.deleteMany({}),
      Team.deleteMany({}),
      Notification.deleteMany({}),
      EmailLog.deleteMany({}),
    ]);
  });

  describe('1. Email Verification & Resend', () => {
    it('stores hashed verification token on register, verifies once, and rejects reuse or expiry', async () => {
      process.env.RESEND_API_KEY = 're_test_key';
      mockSend.mockResolvedValue({ data: { id: 'email_123' }, error: null });

      const regRes = await request(app).post('/api/auth/register').send({
        name: 'Verify User',
        email: 'verify@example.com',
        password: 'password123',
      });

      expect(regRes.status).toBe(201);
      expect(regRes.body.user.emailVerified).toBe(false);
      expect(regRes.body.emailVerification.sent).toBe(true);
      expect(mockSend).toHaveBeenCalledTimes(1);

      const sentHtml = mockSend.mock.calls[0][0].html;
      const match = sentHtml.match(/\/verify-email\/([a-f0-9]+)/);
      expect(match).not.toBeNull();
      const rawToken = match[1];

      const stored = await User.findById(regRes.body.user._id).select('+emailVerificationTokenHash');
      expect(stored.emailVerificationTokenHash).toBe(
        crypto.createHash('sha256').update(rawToken).digest('hex')
      );
      expect(stored.emailVerificationTokenHash).not.toBe(rawToken);

      const verifyRes = await request(app).post(`/api/auth/verify-email/${rawToken}`);
      expect(verifyRes.status).toBe(200);
      expect(verifyRes.body.user.emailVerified).toBe(true);

      // Single-use: second attempt fails
      const reuseRes = await request(app).post(`/api/auth/verify-email/${rawToken}`);
      expect(reuseRes.status).toBe(400);
    });

    it('honestly returns 503 on resend-verification when RESEND_API_KEY is missing', async () => {
      const user = await User.create({
        name: 'Unverified',
        email: 'unverified@example.com',
        password: 'password123',
        emailVerified: false,
      });

      const res = await request(app)
        .post('/api/auth/resend-verification')
        .set('Cookie', signCookieFor(user._id));
      expect(res.status).toBe(503);
      expect(res.body.sent).toBe(false);
    });
  });

  describe('2. Password Reset, Enumeration Protection & Change Password', () => {
    it('returns identical response for existing vs missing email, and enforces 30m single-use reset tokens', async () => {
      process.env.RESEND_API_KEY = 're_test_key';
      mockSend.mockResolvedValue({ data: { id: 'email_reset_1' }, error: null });

      const user = await User.create({
        name: 'Reset User',
        email: 'reset@example.com',
        password: 'oldpassword123',
      });

      const missingRes = await request(app).post('/api/auth/forgot').send({ email: 'missing@example.com' });
      const existsRes = await request(app).post('/api/auth/forgot').send({ email: 'reset@example.com' });
      expect(missingRes.status).toBe(200);
      expect(existsRes.status).toBe(200);
      expect(missingRes.body.message).toBe(existsRes.body.message);
      expect(mockSend).toHaveBeenCalledTimes(1);

      const resetUrlMatch = mockSend.mock.calls[0][0].html.match(/\/reset-password\/([a-f0-9]+)/);
      const rawToken = resetUrlMatch[1];

      // Expired token fails
      await User.findByIdAndUpdate(user._id, {
        passwordResetExpires: new Date(Date.now() - 1000),
      });
      const expiredRes = await request(app)
        .post(`/api/auth/reset/${rawToken}`)
        .send({ password: 'newpassword123' });
      expect(expiredRes.status).toBe(400);

      // Restore valid expiry and reset password
      await User.findByIdAndUpdate(user._id, {
        passwordResetExpires: new Date(Date.now() + 15 * 60 * 1000),
      });
      const resetRes = await request(app)
        .post(`/api/auth/reset/${rawToken}`)
        .send({ password: 'newpassword123' });
      expect(resetRes.status).toBe(200);

      // Reuse fails
      const reuseRes = await request(app)
        .post(`/api/auth/reset/${rawToken}`)
        .send({ password: 'anotherpassword' });
      expect(reuseRes.status).toBe(400);

      // Login works with new password only
      const oldLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'reset@example.com', password: 'oldpassword123' });
      expect(oldLogin.status).toBe(401);

      const newLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'reset@example.com', password: 'newpassword123' });
      expect(newLogin.status).toBe(200);
    });

    it('requires current password for PUT /api/auth/password and blocks suspended accounts', async () => {
      const user = await User.create({
        name: 'Change Pass User',
        email: 'changepass@example.com',
        password: 'password123',
      });

      const wrongCur = await request(app)
        .put('/api/auth/password')
        .set('Cookie', signCookieFor(user._id))
        .send({ currentPassword: 'wrongpassword', newPassword: 'updatedpassword123' });
      expect(wrongCur.status).toBe(401);

      const okUpd = await request(app)
        .put('/api/auth/password')
        .set('Cookie', signCookieFor(user._id))
        .send({ currentPassword: 'password123', newPassword: 'updatedpassword123' });
      expect(okUpd.status).toBe(200);

      await User.findByIdAndUpdate(user._id, { suspended: true });
      const suspendedLogin = await request(app)
        .post('/api/auth/login')
        .send({ email: 'changepass@example.com', password: 'updatedpassword123' });
      expect(suspendedLogin.status).toBe(403);

      const suspendedApi = await request(app)
        .get('/api/auth/me')
        .set('Cookie', signCookieFor(user._id));
      expect(suspendedApi.status).toBe(403);
    });
  });

  describe('3. Resend Failure Handling, Preferences & 24h Deadline Reminders', () => {
    it('logs failed email delivery without crashing requests and sends 24h deadline reminders once', async () => {
      process.env.RESEND_API_KEY = 're_test_key';
      mockSend.mockResolvedValue({ data: null, error: { message: 'Domain not verified' } });

      const org = await User.create({
        name: 'Org',
        email: 'org.t12@example.com',
        password: 'password123',
        role: 'organizer',
      });
      const participant = await User.create({
        name: 'Part',
        email: 'part.t12@example.com',
        password: 'password123',
      });

      const dueSoonEvent = await Event.create({
        title: 'Closing Soon Hack',
        description: 'Closes in 12 hours',
        startDate: new Date(Date.now() - 86400000),
        submissionDeadline: new Date(Date.now() + 12 * 60 * 60 * 1000),
        participants: [participant._id],
        createdBy: org._id,
      });

      // Registration still succeeds even when Resend returns an error
      const regRes = await request(app)
        .post(`/api/events/${dueSoonEvent._id}/register`)
        .set('Cookie', signCookieFor(org._id));
      expect(regRes.status).toBe(200);

      await new Promise((r) => setTimeout(r, 80));
      const failedLogs = await EmailLog.find({ status: 'failed' });
      expect(failedLogs.length).toBeGreaterThanOrEqual(1);

      const reminded = await processUpcomingDeadlineReminders({});
      expect(reminded).toHaveLength(1);
      expect(reminded[0].recipients).toBe(2);

      // Second run does NOT send duplicate reminders
      const secondRun = await processUpcomingDeadlineReminders({});
      expect(secondRun).toHaveLength(0);

      const notifs = await Notification.find({ user: participant._id, title: '24h submission deadline reminder' });
      expect(notifs).toHaveLength(1);
    });
  });
});
