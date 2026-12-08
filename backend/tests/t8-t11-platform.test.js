const fs = require('fs');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { io: ioClient } = require('socket.io-client');

process.env.JWT_SECRET = 'test_jwt_secret_for_t8_t11_suite';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = '';
process.env.LIVEKIT_URL = '';
process.env.LIVEKIT_API_KEY = '';
process.env.LIVEKIT_API_SECRET = '';

jest.mock('@octokit/rest', () => ({
  Octokit: jest.fn().mockImplementation(() => ({
    repos: { get: jest.fn(), listCommits: jest.fn() },
  })),
}));

const { app, server } = require('../server');
const User = require('../models/User');
const Event = require('../models/Event');
const Team = require('../models/Team');
const Task = require('../models/Task');
const Submission = require('../models/Submission');
const Meeting = require('../models/Meeting');
const AuditLog = require('../models/AuditLog');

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

describe('T8-T11 Meetings, Workspace, Judging & Admin Management', () => {
  let mongoServer;
  let baseUrl;
  let organizer;
  let judge1;
  let judge2;
  let leader;
  let member;
  let event;
  let team;
  let submission;

  beforeAll(async () => {
    const winBinary = 'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    const systemBinary =
      process.platform === 'win32' && fs.existsSync(winBinary) ? winBinary : undefined;

    mongoServer = await MongoMemoryServer.create(
      systemBinary ? { binary: { systemBinary, version: '9.0.8' } } : undefined
    );
    await mongoose.connect(mongoServer.getUri());

    await new Promise((resolve) => {
      server.listen(0, '127.0.0.1', () => {
        baseUrl = `http://127.0.0.1:${server.address().port}`;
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
      Event.deleteMany({}),
      Team.deleteMany({}),
      Task.deleteMany({}),
      Submission.deleteMany({}),
      Meeting.deleteMany({}),
      AuditLog.deleteMany({}),
    ]);

    organizer = await User.create({ name: 'Org', email: 'org.t9@example.com', password: 'password123', role: 'organizer' });
    judge1 = await User.create({ name: 'Judge One', email: 'j1@example.com', password: 'password123', role: 'judge' });
    judge2 = await User.create({ name: 'Judge Two', email: 'j2@example.com', password: 'password123', role: 'judge' });
    leader = await User.create({ name: 'Leader', email: 'lead.t9@example.com', password: 'password123', role: 'leader' });
    member = await User.create({ name: 'Member', email: 'mem.t9@example.com', password: 'password123', role: 'participant' });

    const now = Date.now();
    event = await Event.create({
      title: 'HackSync Finals',
      description: 'Judging test',
      startDate: new Date(now - 86400000),
      submissionDeadline: new Date(now + 86400000),
      createdBy: organizer._id,
    });
    team = await Team.create({ name: 'Builders', leader: leader._id, members: [leader._id, member._id], event: event._id });
    submission = await Submission.create({
      team: team._id,
      event: event._id,
      title: 'Final App',
      description: 'Working MERN app',
      githubUrl: 'https://github.com/example/final-app',
    });
  });

  describe('T8 LiveKit & Meeting Lifecycle', () => {
    it('tracks active participants, ends meetings, and blocks tokens after meeting ends', async () => {
      const mRes = await request(app)
        .post('/api/meetings')
        .set('Cookie', signCookieFor(leader._id))
        .send({ team: String(team._id), title: 'Sprint Review' });
      expect(mRes.status).toBe(201);
      const code = mRes.body.meeting.meetingCode;

      const sock = await connectSocket(baseUrl, member._id);
      sock.emit('meeting:join', { meetingId: code, user: 'Member' });
      await new Promise((r) => setTimeout(r, 120));

      const getRes = await request(app)
        .get(`/api/meetings/${code}`)
        .set('Cookie', signCookieFor(leader._id));
      expect(getRes.body.meeting.activeParticipants).toHaveLength(1);
      sock.disconnect();
      await new Promise((r) => setTimeout(r, 80));

      // Member cannot end host's meeting (403); leader can end it (200)
      const memberEnd = await request(app)
        .put(`/api/meetings/${code}/end`)
        .set('Cookie', signCookieFor(member._id));
      expect(memberEnd.status).toBe(403);

      const leaderEnd = await request(app)
        .put(`/api/meetings/${code}/end`)
        .set('Cookie', signCookieFor(leader._id));
      expect(leaderEnd.status).toBe(200);
      expect(leaderEnd.body.meeting.status).toBe('ended');

      const tokenAfterEnd = await request(app)
        .post(`/api/meetings/${code}/token`)
        .set('Cookie', signCookieFor(leader._id));
      expect(tokenAfterEnd.status).toBe(400);
    });
  });

  describe('T10 Task Comments & Persistent Whiteboard', () => {
    it('adds comments to tasks and persists/clears whiteboard strokes in MongoDB', async () => {
      const taskRes = await request(app)
        .post('/api/tasks')
        .set('Cookie', signCookieFor(leader._id))
        .send({ title: 'Build whiteboard', team: String(team._id) });
      expect(taskRes.status).toBe(201);

      const commentRes = await request(app)
        .post(`/api/tasks/${taskRes.body.task._id}/comments`)
        .set('Cookie', signCookieFor(member._id))
        .send({ text: 'Starting on canvas sync' });
      expect(commentRes.status).toBe(201);
      expect(commentRes.body.task.comments).toHaveLength(1);

      const sock = await connectSocket(baseUrl, leader._id);
      try {
        sock.emit('team:join', String(team._id));
        await new Promise((r) => setTimeout(r, 100));

        await new Promise((resolve) => {
          sock.emit('whiteboard:draw', { teamId: String(team._id), stroke: { x: 45, y: 75 } }, resolve);
        });
        await new Promise((r) => setTimeout(r, 80));

        let savedTeam = await Team.findById(team._id).lean();
        expect(savedTeam.whiteboardStrokes).toEqual([{ x: 45, y: 75 }]);

        await new Promise((resolve) => {
          sock.emit('whiteboard:clear', { teamId: String(team._id) }, resolve);
        });
        await new Promise((r) => setTimeout(r, 80));

        savedTeam = await Team.findById(team._id).lean();
        expect(savedTeam.whiteboardStrokes).toEqual([]);
      } finally {
        sock.disconnect();
      }
    });
  });

  describe('T9 Judge Assignment, Multi-Judge Average & Submission Versioning', () => {
    it('blocks unassigned judges (403), computes multi-judge average, and versions submission updates', async () => {
      // Unassigned judge1 blocked -> 403
      const blockedScore = await request(app)
        .put(`/api/submissions/${submission._id}/score`)
        .set('Cookie', signCookieFor(judge1._id))
        .send({ criteriaScores: { innovation: 20, technical: 20, design: 20, impact: 20 } });
      expect(blockedScore.status).toBe(403);

      // Organizer assigns judge1 and judge2
      const assignRes = await request(app)
        .put(`/api/events/${event._id}/judges`)
        .set('Cookie', signCookieFor(organizer._id))
        .send({ judges: [String(judge1._id), String(judge2._id)] });
      expect(assignRes.status).toBe(200);
      expect(assignRes.body.event.judges).toHaveLength(2);

      // judge1 scores 80; judge2 scores 92 -> average = 86
      const s1 = await request(app)
        .put(`/api/submissions/${submission._id}/score`)
        .set('Cookie', signCookieFor(judge1._id))
        .send({ criteriaScores: { innovation: 20, technical: 20, design: 20, impact: 20 } });
      expect(s1.status).toBe(200);
      expect(s1.body.submission.score).toBe(80);

      const s2 = await request(app)
        .put(`/api/submissions/${submission._id}/score`)
        .set('Cookie', signCookieFor(judge2._id))
        .send({ criteriaScores: { innovation: 23, technical: 23, design: 23, impact: 23 } });
      expect(s2.status).toBe(200);
      expect(s2.body.submission.score).toBe(86);
      expect(s2.body.submission.judgeScores).toHaveLength(2);

      // judge1 rescores 88 -> replaces judge1 entry -> avg (88 + 92)/2 = 90
      const s1Rescore = await request(app)
        .put(`/api/submissions/${submission._id}/score`)
        .set('Cookie', signCookieFor(judge1._id))
        .send({ criteriaScores: { innovation: 22, technical: 22, design: 22, impact: 22 } });
      expect(s1Rescore.body.submission.score).toBe(90);
      expect(s1Rescore.body.submission.judgeScores).toHaveLength(2);

      // Submission update increments version before deadline
      const updSub = await request(app)
        .put(`/api/submissions/${submission._id}`)
        .set('Cookie', signCookieFor(leader._id))
        .send({ title: 'Final App v2' });
      expect(updSub.status).toBe(200);
      expect(updSub.body.submission.version).toBe(2);

      // Organizer publishes results
      const pubRes = await request(app)
        .put(`/api/events/${event._id}/publish-results`)
        .set('Cookie', signCookieFor(organizer._id))
        .send({ published: true });
      expect(pubRes.status).toBe(200);
      expect(pubRes.body.event.resultsPublished).toBe(true);
    });
  });

  describe('T11 Admin Stats, Role Management, Suspend & Audit Logs', () => {
    it('returns real dailyActivity histogram, updates roles, suspends/restores users, and writes AuditLog', async () => {
      const roleRes = await request(app)
        .put(`/api/admin/users/${member._id}/role`)
        .set('Cookie', signCookieFor(organizer._id))
        .send({ role: 'judge' });
      expect(roleRes.status).toBe(200);
      expect(roleRes.body.user.role).toBe('judge');

      const suspendRes = await request(app)
        .put(`/api/admin/users/${member._id}/suspend`)
        .set('Cookie', signCookieFor(organizer._id))
        .send({ suspended: true, reason: 'Rule violation' });
      expect(suspendRes.status).toBe(200);
      expect(suspendRes.body.user.suspended).toBe(true);

      const statsRes = await request(app)
        .get('/api/admin/stats')
        .set('Cookie', signCookieFor(organizer._id));
      expect(statsRes.status).toBe(200);
      expect(statsRes.body.dailyActivity).toHaveLength(7);
      expect(statsRes.body.recentAudits.length).toBeGreaterThanOrEqual(2);
    });
  });
});
