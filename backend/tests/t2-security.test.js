const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { io: ioClient } = require('socket.io-client');

process.env.JWT_SECRET = 'test_jwt_secret_for_t2_security_suite';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = '';
process.env.CLIENT_URL = 'http://localhost:5173';
process.env.GEMINI_API_KEY = '';
process.env.CLOUDINARY_CLOUD_NAME = '';
process.env.CLOUDINARY_API_KEY = '';
process.env.CLOUDINARY_API_SECRET = '';

jest.mock('@octokit/rest', () => ({
  Octokit: jest.fn().mockImplementation(() => ({
    repos: {
      get: jest.fn(),
      listCommits: jest.fn(),
    },
  })),
}));

const { app, server } = require('../server');
const User = require('../models/User');
const Team = require('../models/Team');
const Task = require('../models/Task');
const Event = require('../models/Event');
const Submission = require('../models/Submission');
const Message = require('../models/Message');
const File = require('../models/File');
const Meeting = require('../models/Meeting');
const Notification = require('../models/Notification');
const AiLog = require('../models/AiLog');

function signCookieFor(userId) {
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return `token=${token}`;
}

function connectSocket(baseUrl, userId) {
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return new Promise((resolve, reject) => {
    const client = ioClient(baseUrl, {
      extraHeaders: { cookie: `token=${token}` },
      transports: ['websocket'],
      forceNew: true,
    });
    client.on('connect', () => resolve(client));
    client.on('connect_error', reject);
  });
}

// Valid 1x1 PNG magic-byte header + minimal bytes
const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe('T2 Medium-Priority Security Audit & Fixes', () => {
  let mongoServer;
  let baseUrl;
  let organizer;
  let judge;
  let leader;
  let member;
  let outsider;
  let event;
  let team;
  let submission;

  beforeAll(async () => {
    const winBinary = 'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    const systemBinary =
      process.env.MONGOMS_SYSTEM_BINARY ||
      (process.platform === 'win32' && fs.existsSync(winBinary) ? winBinary : undefined);

    mongoServer = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary, version: '9.0.8' } } : undefined
    );
    await mongoose.connect(mongoServer.getUri());

    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        const addr = server.address();
        baseUrl = `http://127.0.0.1:${addr.port}`;
        resolve();
      });
    });
  }, 60000);

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
    await mongoose.disconnect();
    if (mongoServer) await mongoServer.stop();
  });

  beforeEach(async () => {
    await Promise.all([
      User.deleteMany({}),
      Team.deleteMany({}),
      Task.deleteMany({}),
      Event.deleteMany({}),
      Submission.deleteMany({}),
      Message.deleteMany({}),
      File.deleteMany({}),
      Meeting.deleteMany({}),
      Notification.deleteMany({}),
      AiLog.deleteMany({}),
    ]);

    organizer = await User.create({
      name: 'Organizer User',
      email: 'org.t2@example.com',
      password: 'password123',
      role: 'organizer',
    });
    judge = await User.create({
      name: 'Judge User',
      email: 'judge.t2@example.com',
      password: 'password123',
      role: 'judge',
    });
    leader = await User.create({
      name: 'Leader User',
      email: 'leader.t2@example.com',
      password: 'password123',
      role: 'leader',
    });
    member = await User.create({
      name: 'Member User',
      email: 'member.t2@example.com',
      password: 'password123',
      role: 'participant',
    });
    outsider = await User.create({
      name: 'Outsider User',
      email: 'outsider.t2@example.com',
      password: 'password123',
      role: 'participant',
    });

    const now = Date.now();
    event = await Event.create({
      title: 'HackSync Security Cup',
      description: 'Security testing event',
      startDate: new Date(now - 3600000),
      submissionDeadline: new Date(now + 86400000),
      judges: [judge._id],
      createdBy: organizer._id,
    });

    team = await Team.create({
      name: 'Team Shield',
      description: 'Test team',
      event: event._id,
      leader: leader._id,
      members: [leader._id, member._id],
    });

    submission = await Submission.create({
      team: team._id,
      event: event._id,
      title: 'Shield App',
      description: 'Initial submission',
      githubUrl: 'https://github.com/example/shield',
    });
  });

  describe('1. Auth, Role Escalation & Password Rules', () => {
    it('rejects unauthenticated requests on protected routes with 401', async () => {
      const checks = await Promise.all([
        request(app).get(`/api/tasks?team=${team._id}`),
        request(app).get(`/api/files/team/${team._id}`),
        request(app).get(`/api/users/${member._id}`),
        request(app).post('/api/ai/chat').send({ message: 'hi' }),
        request(app).put(`/api/submissions/${submission._id}/score`).send({ score: 80 }),
      ]);
      checks.forEach((res) => expect(res.status).toBe(401));
    });

    it('enforces minimum 8-character password and never trusts client role on register', async () => {
      const shortRes = await request(app).post('/api/auth/register').send({
        name: 'Short Pass',
        email: 'short@example.com',
        password: '1234567',
      });
      expect(shortRes.status).toBe(400);

      const okRes = await request(app).post('/api/auth/register').send({
        name: 'New User',
        email: 'newuser.t2@example.com',
        password: 'strongpassword',
        role: 'organizer',
      });
      expect(okRes.status).toBe(201);
      expect(okRes.body.user.role).toBe('participant');
    });

    it('blocks unauthorized roles from admin and judging routes with 403', async () => {
      const res1 = await request(app)
        .get('/api/users')
        .set('Cookie', signCookieFor(member._id));
      expect(res1.status).toBe(403);

      const res2 = await request(app)
        .post('/api/events')
        .set('Cookie', signCookieFor(leader._id))
        .send({
          title: 'Fake Event',
          description: 'Desc',
          startDate: new Date().toISOString(),
          submissionDeadline: new Date(Date.now() + 100000).toISOString(),
        });
      expect(res2.status).toBe(403);

      const res3 = await request(app)
        .put(`/api/submissions/${submission._id}/score`)
        .set('Cookie', signCookieFor(leader._id))
        .send({ score: 90 });
      expect(res3.status).toBe(403);
    });
  });

  describe('2. Profile Privacy & Cascade User Deletion', () => {
    it('hides email and role in GET /api/users/:id from other users, shows them to self and organizer', async () => {
      const otherRes = await request(app)
        .get(`/api/users/${leader._id}`)
        .set('Cookie', signCookieFor(outsider._id));
      expect(otherRes.status).toBe(200);
      expect(otherRes.body.user.name).toBe('Leader User');
      expect(otherRes.body.user.email).toBeUndefined();
      expect(otherRes.body.user.role).toBeUndefined();

      const selfRes = await request(app)
        .get(`/api/users/${leader._id}`)
        .set('Cookie', signCookieFor(leader._id));
      expect(selfRes.status).toBe(200);
      expect(selfRes.body.user.email).toBe('leader.t2@example.com');
      expect(selfRes.body.user.role).toBe('leader');

      const orgRes = await request(app)
        .get(`/api/users/${leader._id}`)
        .set('Cookie', signCookieFor(organizer._id));
      expect(orgRes.status).toBe(200);
      expect(orgRes.body.user.email).toBe('leader.t2@example.com');
      expect(orgRes.body.user.role).toBe('leader');
    });

    it('forbids deleting another user unless organizer, and cleans up solo team + assets on delete', async () => {
      const forbidden = await request(app)
        .delete(`/api/users/${member._id}`)
        .set('Cookie', signCookieFor(outsider._id));
      expect(forbidden.status).toBe(403);

      // Create solo team owned by outsider with task, message, file, meeting, submission, notification, aiLog
      const soloTeam = await Team.create({
        name: 'Solo Team',
        leader: outsider._id,
        members: [outsider._id],
      });
      await Task.create({ title: 'Solo task', team: soloTeam._id, createdBy: outsider._id });
      await Message.create({ team: soloTeam._id, sender: outsider._id, text: 'hello' });
      await Meeting.create({
        team: soloTeam._id,
        title: 'Solo sync',
        meetingCode: 'solo1234',
        host: outsider._id,
      });
      await Submission.create({
        team: soloTeam._id,
        event: event._id,
        title: 'Solo Sub',
        description: 'Desc',
        githubUrl: 'https://github.com/example/solo',
      });
      await Notification.create({ user: outsider._id, title: 'Alert', message: 'hi' });
      await AiLog.create({ user: outsider._id, feature: 'chat', promptLength: 10 });

      const tmpUpload = path.join(__dirname, '..', 'uploads', `test_delete_${Date.now()}.png`);
      fs.mkdirSync(path.dirname(tmpUpload), { recursive: true });
      fs.writeFileSync(tmpUpload, VALID_PNG_BUFFER);
      await File.create({
        team: soloTeam._id,
        uploadedBy: outsider._id,
        originalName: 'test.png',
        fileCategory: 'image',
        mimeType: 'image/png',
        extension: '.png',
        size: VALID_PNG_BUFFER.length,
        url: '/api/files/x/download',
        storage: 'local',
        publicId: 'test.png',
        localPath: tmpUpload,
      });

      const delRes = await request(app)
        .delete(`/api/users/${outsider._id}`)
        .set('Cookie', signCookieFor(outsider._id));
      expect(delRes.status).toBe(200);

      expect(await User.findById(outsider._id)).toBeNull();
      expect(await Team.findById(soloTeam._id)).toBeNull();
      expect(await Task.countDocuments({ team: soloTeam._id })).toBe(0);
      expect(await Message.countDocuments({ team: soloTeam._id })).toBe(0);
      expect(await Meeting.countDocuments({ team: soloTeam._id })).toBe(0);
      expect(await Submission.countDocuments({ team: soloTeam._id })).toBe(0);
      expect(await File.countDocuments({ team: soloTeam._id })).toBe(0);
      expect(await Notification.countDocuments({ user: outsider._id })).toBe(0);
      expect(await AiLog.countDocuments({ user: outsider._id })).toBe(0);
      expect(fs.existsSync(tmpUpload)).toBe(false);
    });

    it('promotes a remaining team member to leader when a multi-member leader is deleted', async () => {
      const delLeaderRes = await request(app)
        .delete(`/api/users/${leader._id}`)
        .set('Cookie', signCookieFor(organizer._id));
      expect(delLeaderRes.status).toBe(200);

      const updatedTeam = await Team.findById(team._id);
      expect(String(updatedTeam.leader)).toBe(String(member._id));
      expect(updatedTeam.members.map(String)).toEqual([String(member._id)]);

      const promotedMember = await User.findById(member._id);
      expect(promotedMember.role).toBe('leader');
    });
  });

  describe('3. Score Validation, Event Mass Assignment & URL/ID Validation', () => {
    it('rejects NaN and out-of-range scores with 400 and accepts valid rubric scores', async () => {
      const bad1 = await request(app)
        .put(`/api/submissions/${submission._id}/score`)
        .set('Cookie', signCookieFor(judge._id))
        .send({ criteriaScores: { innovation: 30, technical: 20, design: 20, impact: 20 } });
      expect(bad1.status).toBe(400);

      const bad2 = await request(app)
        .put(`/api/submissions/${submission._id}/score`)
        .set('Cookie', signCookieFor(judge._id))
        .send({ criteriaScores: { innovation: 'abc', technical: 10, design: 10, impact: 10 } });
      expect(bad2.status).toBe(400);

      const bad3 = await request(app)
        .put(`/api/submissions/${submission._id}/score`)
        .set('Cookie', signCookieFor(judge._id))
        .send({ score: 150 });
      expect(bad3.status).toBe(400);

      const okRes = await request(app)
        .put(`/api/submissions/${submission._id}/score`)
        .set('Cookie', signCookieFor(judge._id))
        .send({
          criteriaScores: { innovation: 22, technical: 24, design: 21, impact: 23 },
          feedback: 'Solid security fixes',
        });
      expect(okRes.status).toBe(200);
      expect(okRes.body.submission.score).toBe(90);
    });

    it('prevents mass-assignment of createdBy on PUT /api/events/:id and rejects bad ObjectIds with 400', async () => {
      const updRes = await request(app)
        .put(`/api/events/${event._id}`)
        .set('Cookie', signCookieFor(organizer._id))
        .send({ title: 'Updated Cup', createdBy: outsider._id, participants: [outsider._id] });
      expect(updRes.status).toBe(200);
      expect(updRes.body.event.title).toBe('Updated Cup');
      expect(String(updRes.body.event.createdBy)).toBe(String(organizer._id));
      expect(updRes.body.event.participants).toHaveLength(0);

      const invalidIdChecks = await Promise.all([
        request(app).get('/api/users/bad-id').set('Cookie', signCookieFor(member._id)),
        request(app).get('/api/teams/bad-id').set('Cookie', signCookieFor(member._id)),
        request(app).get('/api/events/bad-id'),
        request(app).get('/api/tasks?team=bad-id').set('Cookie', signCookieFor(member._id)),
        request(app).get('/api/files/bad-id/download').set('Cookie', signCookieFor(member._id)),
      ]);
      invalidIdChecks.forEach((r) => expect(r.status).toBe(400));
    });

    it('rejects javascript: URLs on workspace and submissions, and rejects non-member access', async () => {
      const xssWs = await request(app)
        .put(`/api/teams/${team._id}/workspace`)
        .set('Cookie', signCookieFor(leader._id))
        .send({ githubRepo: 'javascript:alert(1)' });
      expect(xssWs.status).toBe(400);

      const outsiderWs = await request(app)
        .put(`/api/teams/${team._id}/workspace`)
        .set('Cookie', signCookieFor(outsider._id))
        .send({ docsContent: 'hijacked' });
      expect(outsiderWs.status).toBe(403);

      const nonLeaderSub = await request(app)
        .post('/api/submissions')
        .set('Cookie', signCookieFor(member._id))
        .send({
          team: String(team._id),
          event: String(event._id),
          title: 'Member Sub',
          description: 'Desc',
          githubUrl: 'https://github.com/example/repo',
        });
      expect(nonLeaderSub.status).toBe(403);

      const xssSub = await request(app)
        .post('/api/submissions')
        .set('Cookie', signCookieFor(leader._id))
        .send({
          team: String(team._id),
          event: String(event._id),
          title: 'XSS Sub',
          description: 'Desc',
          githubUrl: 'javascript:alert(1)',
        });
      expect(xssSub.status).toBe(400);
    });
  });

  describe('4. File Upload Magic Bytes, Size Limits & Authorization', () => {
    it('rejects spoofed image magic bytes and oversized uploads, and blocks non-member file access', async () => {
      const fakePng = Buffer.from('not really a png <script>alert(1)</script>');

      const fakeAvatarRes = await request(app)
        .post('/api/users/avatar')
        .set('Cookie', signCookieFor(member._id))
        .attach('photo', fakePng, { filename: 'evil.png', contentType: 'image/png' });
      expect(fakeAvatarRes.status).toBe(400);

      const fakeTeamFileRes = await request(app)
        .post(`/api/files/team/${team._id}`)
        .set('Cookie', signCookieFor(member._id))
        .attach('file', fakePng, { filename: 'evil.png', contentType: 'image/png' });
      expect(fakeTeamFileRes.status).toBe(400);

      const oversizedImage = Buffer.concat([VALID_PNG_BUFFER, Buffer.alloc(5 * 1024 * 1024 + 100)]);
      const bigRes = await request(app)
        .post(`/api/files/team/${team._id}`)
        .set('Cookie', signCookieFor(member._id))
        .attach('file', oversizedImage, { filename: 'huge.png', contentType: 'image/png' });
      expect(bigRes.status).toBe(400);

      // Valid upload by leader
      const uploadRes = await request(app)
        .post(`/api/files/team/${team._id}`)
        .set('Cookie', signCookieFor(leader._id))
        .attach('file', VALID_PNG_BUFFER, { filename: 'valid.png', contentType: 'image/png' });
      expect(uploadRes.status).toBe(201);
      const fileId = uploadRes.body.file._id;

      // Outsider cannot download or delete; non-uploader member cannot delete
      const outsiderDl = await request(app)
        .get(`/api/files/${fileId}/download`)
        .set('Cookie', signCookieFor(outsider._id));
      expect(outsiderDl.status).toBe(403);

      const memberDel = await request(app)
        .delete(`/api/files/${fileId}`)
        .set('Cookie', signCookieFor(member._id));
      expect(memberDel.status).toBe(403);

      // Leader can download and delete (cleans up disk asset too)
      const leaderDl = await request(app)
        .get(`/api/files/${fileId}/download`)
        .set('Cookie', signCookieFor(leader._id));
      expect(leaderDl.status).toBe(200);

      const leaderDel = await request(app)
        .delete(`/api/files/${fileId}`)
        .set('Cookie', signCookieFor(leader._id));
      expect(leaderDel.status).toBe(200);
    });
  });

  describe('5. AI Prompt Length Caps, Production Origin Check, Urlencoded Removal & Socket Meeting Signal', () => {
    it('rejects AI prompts exceeding 2000 characters with 400', async () => {
      const longPrompt = 'a'.repeat(2001);
      const [chatRes, planRes, revRes, anaRes, docRes] = await Promise.all([
        request(app).post('/api/ai/chat').set('Cookie', signCookieFor(member._id)).send({ message: longPrompt }),
        request(app).post('/api/ai/plan-tasks').set('Cookie', signCookieFor(member._id)).send({ projectDescription: longPrompt }),
        request(app).post('/api/ai/review').set('Cookie', signCookieFor(member._id)).send({ description: longPrompt }),
        request(app).post('/api/ai/analyzer').set('Cookie', signCookieFor(member._id)).send({ idea: longPrompt }),
        request(app).post('/api/ai/document').set('Cookie', signCookieFor(member._id)).send({ description: longPrompt }),
      ]);
      [chatRes, planRes, revRes, anaRes, docRes].forEach((r) => expect(r.status).toBe(400));
    });

    it('does not parse urlencoded form bodies and enforces Origin check in production', async () => {
      const formRes = await request(app)
        .post('/api/auth/login')
        .set('Content-Type', 'application/x-www-form-urlencoded')
        .send('email=leader.t2@example.com&password=password123');
      expect(formRes.status).toBe(400);

      const prevEnv = process.env.NODE_ENV;
      process.env.NODE_ENV = 'production';
      try {
        const missingOrigin = await request(app)
          .post('/api/auth/login')
          .send({ email: 'leader.t2@example.com', password: 'password123' });
        expect(missingOrigin.status).toBe(403);

        const evilOrigin = await request(app)
          .post('/api/auth/login')
          .set('Origin', 'https://evil.example.com')
          .send({ email: 'leader.t2@example.com', password: 'password123' });
        expect(evilOrigin.status).toBe(403);

        const validOrigin = await request(app)
          .post('/api/auth/login')
          .set('Origin', 'http://localhost:5173')
          .send({ email: 'leader.t2@example.com', password: 'password123' });
        expect(validOrigin.status).toBe(200);
      } finally {
        process.env.NODE_ENV = prevEnv;
      }
    });

    it('restricts Socket.IO meeting:signal to members in the same meeting room', async () => {
      const meeting = await Meeting.create({
        team: team._id,
        title: 'Room Guard Test',
        meetingCode: 'guard999',
        host: leader._id,
      });

      const leaderSock = await connectSocket(baseUrl, leader._id);
      const memberSock = await connectSocket(baseUrl, member._id);
      const outsiderSock = await connectSocket(baseUrl, outsider._id);

      try {
        leaderSock.emit('meeting:join', { meetingId: meeting.meetingCode, user: 'Leader' });
        memberSock.emit('meeting:join', { meetingId: meeting.meetingCode, user: 'Member' });
        outsiderSock.emit('meeting:join', { meetingId: meeting.meetingCode, user: 'Outsider' });
        await new Promise((r) => setTimeout(r, 120));

        const received = [];
        memberSock.on('meeting:signal', (data) => received.push(data));

        // Outsider cannot relay meeting:signal to memberSock
        outsiderSock.emit('meeting:signal', { to: memberSock.id, signal: { type: 'fake' }, user: 'Outsider' });
        await new Promise((r) => setTimeout(r, 80));
        expect(received).toHaveLength(0);

        // Authorized leader in the same meeting room can signal memberSock
        leaderSock.emit('meeting:signal', { to: memberSock.id, signal: { type: 'offer' }, user: 'Leader' });
        await new Promise((r) => setTimeout(r, 80));
        expect(received).toHaveLength(1);
        expect(received[0].signal).toEqual({ type: 'offer' });
      } finally {
        leaderSock.disconnect();
        memberSock.disconnect();
        outsiderSock.disconnect();
      }
    });
  });
});
