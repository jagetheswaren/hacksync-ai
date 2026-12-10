const fs = require('fs');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_for_t15_launch_suite';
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
const Team = require('../models/Team');
const Event = require('../models/Event');
const Submission = require('../models/Submission');
const Meeting = require('../models/Meeting');

function signCookieFor(userId) {
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return `token=${token}`;
}

describe('T15 Production Launch Hardening', () => {
  let mongoServer;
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
    await Promise.all([
      User.deleteMany({}),
      Team.deleteMany({}),
      Event.deleteMany({}),
      Submission.deleteMany({}),
      Meeting.deleteMany({}),
    ]);
    organizer = await User.create({ name: 'Org', email: 'org.t15@example.com', password: 'password123', role: 'organizer' });
    judge = await User.create({ name: 'Judge', email: 'judge.t15@example.com', password: 'password123', role: 'judge' });
    leader = await User.create({ name: 'Lead', email: 'lead.t15@example.com', password: 'password123', role: 'leader' });
    member = await User.create({ name: 'Mem', email: 'mem.t15@example.com', password: 'password123', role: 'participant' });
    outsider = await User.create({ name: 'Out', email: 'out.t15@example.com', password: 'password123', role: 'participant' });

    event = await Event.create({
      title: 'Launch Event',
      description: 'Event for launch hardening tests',
      startDate: new Date(Date.now() - 3600000),
      submissionDeadline: new Date(Date.now() + 86400000),
      judges: [judge._id],
      createdBy: organizer._id,
    });
    team = await Team.create({
      name: 'Launch Team',
      event: event._id,
      leader: leader._id,
      members: [leader._id, member._id],
      githubRepo: 'https://github.com/example/launch',
      docsContent: '# Secret internal roadmap',
      roadmap: [{ title: 'Internal milestone', status: 'planned', targetDate: '2026-12-31' }],
      demoScript: 'private demo script',
      designFolder: 'private design folder',
    });
    submission = await Submission.create({
      team: team._id,
      event: event._id,
      title: 'Launch App',
      description: 'A real submission',
      githubUrl: 'https://github.com/example/launch',
    });
  });

  describe('Team workspace privacy', () => {
    it('does not leak private workspace fields to non-members', async () => {
      const res = await request(app)
        .get(`/api/teams/${team._id}`)
        .set('Cookie', signCookieFor(outsider._id));
      expect(res.status).toBe(200);
      expect(res.body.team.docsContent).toBeUndefined();
      expect(res.body.team.githubRepo).toBeUndefined();
      expect(res.body.team.roadmap).toBeUndefined();
      expect(res.body.team.demoScript).toBeUndefined();
      expect(res.body.team.designFolder).toBeUndefined();
      expect(res.body.team.whiteboardStrokes).toBeUndefined();
      expect(res.body.team.joinRequests).toBeUndefined();
      expect(res.body.team.name).toBe('Launch Team');
    });

    it('keeps private workspace fields visible to members', async () => {
      const res = await request(app)
        .get(`/api/teams/${team._id}`)
        .set('Cookie', signCookieFor(leader._id));
      expect(res.status).toBe(200);
      expect(res.body.team.docsContent).toBe('# Secret internal roadmap');
      expect(res.body.team.githubRepo).toBe('https://github.com/example/launch');
    });

    it('does not leak private workspace fields in the public team list', async () => {
      const res = await request(app).get('/api/teams');
      expect(res.status).toBe(200);
      const found = res.body.teams.find((t) => t._id === String(team._id));
      expect(found).toBeDefined();
      expect(found.docsContent).toBeUndefined();
      expect(found.githubRepo).toBeUndefined();
      expect(found.roadmap).toBeUndefined();
    });
  });

  describe('Score publication rules', () => {
    beforeEach(async () => {
      await request(app)
        .put(`/api/submissions/${submission._id}/score`)
        .set('Cookie', signCookieFor(judge._id))
        .send({ criteriaScores: { innovation: 20, technical: 20, design: 20, impact: 20 }, feedback: 'Private judge notes' });
    });

    it('hides scores and judge feedback from anonymous users before publication', async () => {
      const res = await request(app).get('/api/submissions');
      expect(res.status).toBe(200);
      const found = res.body.submissions.find((s) => s._id === String(submission._id));
      expect(found).toBeDefined();
      expect(found.score).toBeUndefined();
      expect(found.judgeScores).toBeUndefined();
      expect(found.feedback).toBeUndefined();
      expect(found.criteriaScores).toBeUndefined();
    });

    it('hides scores from an unrelated signed-in participant before publication', async () => {
      const res = await request(app)
        .get('/api/submissions')
        .set('Cookie', signCookieFor(outsider._id));
      expect(res.status).toBe(200);
      const found = res.body.submissions.find((s) => s._id === String(submission._id));
      expect(found.score).toBeUndefined();
      expect(found.judgeScores).toBeUndefined();
    });

    it('shows scores to the assigned judge and to the submitting team', async () => {
      const judgeRes = await request(app)
        .get('/api/submissions')
        .set('Cookie', signCookieFor(judge._id));
      const judgeFound = judgeRes.body.submissions.find((s) => s._id === String(submission._id));
      expect(judgeFound.score).toBe(80);

      const teamRes = await request(app)
        .get('/api/submissions')
        .set('Cookie', signCookieFor(member._id));
      const teamFound = teamRes.body.submissions.find((s) => s._id === String(submission._id));
      expect(teamFound.score).toBe(80);
    });

    it('publishes scores publicly once results are published', async () => {
      await request(app)
        .put(`/api/events/${event._id}/publish-results`)
        .set('Cookie', signCookieFor(organizer._id))
        .send({ published: true });

      const res = await request(app).get('/api/submissions');
      const found = res.body.submissions.find((s) => s._id === String(submission._id));
      expect(found.score).toBe(80);
      expect(found.judgeScores).toBeDefined();
    });

    it('rejects scoring after results are published', async () => {
      await request(app)
        .put(`/api/events/${event._id}/publish-results`)
        .set('Cookie', signCookieFor(organizer._id))
        .send({ published: true });

      const res = await request(app)
        .put(`/api/submissions/${submission._id}/score`)
        .set('Cookie', signCookieFor(judge._id))
        .send({ criteriaScores: { innovation: 25, technical: 25, design: 25, impact: 25 } });
      expect(res.status).toBe(409);
    });

    it('locks submission edits after results are published', async () => {
      await request(app)
        .put(`/api/events/${event._id}/publish-results`)
        .set('Cookie', signCookieFor(organizer._id))
        .send({ published: true });

      const res = await request(app)
        .put(`/api/submissions/${submission._id}`)
        .set('Cookie', signCookieFor(leader._id))
        .send({ title: 'Renamed after publish' });
      expect(res.status).toBe(409);
    });
  });

  describe('Meeting lifecycle authorization', () => {
    let meeting;

    beforeEach(async () => {
      meeting = await Meeting.create({
        team: team._id,
        title: 'Launch sync',
        meetingCode: 'abc12345',
        host: leader._id,
        status: 'live',
      });
    });

    it('allows only host/leader/organizer to end a meeting via the notes endpoint', async () => {
      const denied = await request(app)
        .put(`/api/meetings/${meeting._id}`)
        .set('Cookie', signCookieFor(member._id))
        .send({ status: 'ended' });
      expect(denied.status).toBe(403);

      const allowed = await request(app)
        .put(`/api/meetings/${meeting._id}`)
        .set('Cookie', signCookieFor(leader._id))
        .send({ status: 'ended' });
      expect(allowed.status).toBe(200);
      expect(allowed.body.meeting.status).toBe('ended');
    });

    it('does not allow a non-member to read or end a meeting', async () => {
      const read = await request(app)
        .get(`/api/meetings/${meeting._id}`)
        .set('Cookie', signCookieFor(outsider._id));
      expect(read.status).toBe(403);

      const end = await request(app)
        .put(`/api/meetings/${meeting._id}/end`)
        .set('Cookie', signCookieFor(outsider._id));
      expect(end.status).toBe(403);
    });

    it('rejects meeting notes writes from non-members', async () => {
      const res = await request(app)
        .put(`/api/meetings/${meeting._id}`)
        .set('Cookie', signCookieFor(outsider._id))
        .send({ notes: 'intrusion' });
      expect(res.status).toBe(403);
    });
  });

  describe('Submission event integrity', () => {
    it('rejects submitting a team to an event it is not registered for', async () => {
      const otherEvent = await Event.create({
        title: 'Unrelated Event',
        description: 'Another event',
        startDate: new Date(Date.now() - 3600000),
        submissionDeadline: new Date(Date.now() + 86400000),
        createdBy: organizer._id,
      });
      const res = await request(app)
        .post('/api/submissions')
        .set('Cookie', signCookieFor(leader._id))
        .send({
          team: team._id,
          event: otherEvent._id,
          title: 'Mismatched submission',
          description: 'Team belongs to a different event',
          githubUrl: 'https://github.com/example/launch',
        });
      expect(res.status).toBe(400);
    });
  });
});
