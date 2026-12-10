const fs = require('fs');
const mongoose = require('mongoose');
const request = require('supertest');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_for_t16_phase2_suite';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = '';
process.env.GEMINI_API_KEY = '';

jest.mock('@octokit/rest', () => ({
  Octokit: jest.fn().mockImplementation(() => ({
    repos: { get: jest.fn(), listCommits: jest.fn() },
  })),
}));

const { app, server } = require('../server');
const User = require('../models/User');
const AiLog = require('../models/AiLog');
const Report = require('../models/Report');

describe('T16 Phase 2 Production Hardening', () => {
  let mongoServer;

  beforeAll(async () => {
    const winBinary = 'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    const systemBinary =
      process.platform === 'win32' && fs.existsSync(winBinary)
        ? { binary: { systemBinary: winBinary, version: '9.0.8' } }
        : undefined;
    mongoServer = await MongoMemoryServer.create(systemBinary ? systemBinary : undefined);
    await mongoose.connect(mongoServer.getUri());
  }, 60000);

  afterAll(async () => {
    if (server.listening) await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  beforeEach(async () => {
    delete process.env.REQUIRE_EMAIL_VERIFICATION;
    delete process.env.AI_GLOBAL_DAILY_QUOTA;
    await Promise.all([User.deleteMany({}), AiLog.deleteMany({}), Report.deleteMany({})]);
  });

  it('GET /api/auth/session returns 200 for unauthenticated and authenticated users', async () => {
    const anon = await request(app).get('/api/auth/session');
    expect(anon.status).toBe(200);
    expect(anon.body.authenticated).toBe(false);

    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Session User',
      email: 'session@example.com',
      password: 'Password123',
    });

    const authed = await agent.get('/api/auth/session');
    expect(authed.status).toBe(200);
    expect(authed.body.authenticated).toBe(true);
    expect(authed.body.user.email).toBe('session@example.com');
  });

  it('locks account after 5 failed login attempts and revokes JWT on password change', async () => {
    const agent = request.agent(app);
    const reg = await agent.post('/api/auth/register').send({
      name: 'Lock User',
      email: 'lock@example.com',
      password: 'Password123',
    });
    expect(reg.status).toBe(201);
    const oldCookie = reg.headers['set-cookie'][0];

    for (let i = 0; i < 5; i++) {
      const bad = await request(app).post('/api/auth/login').send({
        email: 'lock@example.com',
        password: 'WrongPassword',
      });
      expect(bad.status).toBe(401);
    }

    const locked = await request(app).post('/api/auth/login').send({
      email: 'lock@example.com',
      password: 'Password123',
    });
    expect(locked.status).toBe(429);

    const chg = await agent.put('/api/auth/password').send({
      currentPassword: 'Password123',
      newPassword: 'NewPassword456',
    });
    expect(chg.status).toBe(200);

    const stale = await request(app).get('/api/auth/me').set('Cookie', oldCookie);
    expect(stale.status).toBe(401);
  });

  it('enforces email verification on AI routes when REQUIRE_EMAIL_VERIFICATION=true and enforces global AI cap', async () => {
    process.env.REQUIRE_EMAIL_VERIFICATION = 'true';
    const agent = request.agent(app);
    await agent.post('/api/auth/register').send({
      name: 'Unverified User',
      email: 'unverified@example.com',
      password: 'Password123',
    });

    const blocked = await agent.post('/api/ai/chat').send({ message: 'Hello AI' });
    expect(blocked.status).toBe(403);
    expect(blocked.body.code).toBe('EMAIL_NOT_VERIFIED');

    await User.updateOne({ email: 'unverified@example.com' }, { $set: { emailVerified: true } });

    process.env.AI_GLOBAL_DAILY_QUOTA = '1';
    const ok = await agent.post('/api/ai/chat').send({ message: 'Hello AI' });
    expect(ok.status).toBe(200);

    const capped = await agent.post('/api/ai/chat').send({ message: 'Second call' });
    expect(capped.status).toBe(429);
  });

  it('supports user data export and abuse report moderation workflow', async () => {
    const org = await User.create({
      name: 'Organizer',
      email: 'org.mod@example.com',
      password: 'Password123',
      role: 'organizer',
    });
    const userAgent = request.agent(app);
    await userAgent.post('/api/auth/register').send({
      name: 'Reporter',
      email: 'reporter@example.com',
      password: 'Password123',
    });

    const exp = await userAgent.get('/api/users/me/export');
    expect(exp.status).toBe(200);
    expect(exp.body.user.email).toBe('reporter@example.com');

    const rep = await userAgent.post('/api/users/report').send({
      targetType: 'message',
      targetId: 'msg_123',
      reason: 'Spam links in team chat',
    });
    expect(rep.status).toBe(201);
    const reportId = rep.body.report._id;

    const nonOrg = await userAgent.get('/api/admin/reports');
    expect(nonOrg.status).toBe(403);

    const orgAgent = request.agent(app);
    await orgAgent.post('/api/auth/login').send({
      email: 'org.mod@example.com',
      password: 'Password123',
    });

    const list = await orgAgent.get('/api/admin/reports');
    expect(list.status).toBe(200);
    expect(list.body.reports).toHaveLength(1);

    const resolved = await orgAgent.put(`/api/admin/reports/${reportId}`).send({
      status: 'resolved',
      resolutionNote: 'Warned user and removed spam.',
    });
    expect(resolved.status).toBe(200);
    expect(resolved.body.report.status).toBe('resolved');
  });
});
