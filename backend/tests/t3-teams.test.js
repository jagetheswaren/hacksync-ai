const fs = require('fs');
const path = require('path');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_for_t3_teams_suite';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = '';
process.env.CLOUDINARY_CLOUD_NAME = '';
process.env.CLOUDINARY_API_KEY = '';
process.env.CLOUDINARY_API_SECRET = '';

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
const Message = require('../models/Message');
const File = require('../models/File');
const Meeting = require('../models/Meeting');
const Submission = require('../models/Submission');

function signCookieFor(userId) {
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return `token=${token}`;
}

const VALID_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

describe('T3 Complete Team Management', () => {
  let mongoServer;
  let organizer;
  let leader;
  let member;
  let applicant1;
  let applicant2;
  let event;
  let team;

  beforeAll(async () => {
    const winBinary = 'C:\\Program Files\\MongoDB\\Server\\9.0\\bin\\mongod.exe';
    const systemBinary =
      process.env.MONGOMS_SYSTEM_BINARY ||
      (process.platform === 'win32' && fs.existsSync(winBinary) ? winBinary : undefined);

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
    await Promise.all([
      User.deleteMany({}),
      Event.deleteMany({}),
      Team.deleteMany({}),
      Task.deleteMany({}),
      Message.deleteMany({}),
      File.deleteMany({}),
      Meeting.deleteMany({}),
      Submission.deleteMany({}),
    ]);

    organizer = await User.create({
      name: 'Organizer T3',
      email: 'org.t3@example.com',
      password: 'password123',
      role: 'organizer',
    });
    leader = await User.create({
      name: 'Leader T3',
      email: 'leader.t3@example.com',
      password: 'password123',
      role: 'leader',
    });
    member = await User.create({
      name: 'Member T3',
      email: 'member.t3@example.com',
      password: 'password123',
      role: 'participant',
    });
    applicant1 = await User.create({
      name: 'Applicant One',
      email: 'app1.t3@example.com',
      password: 'password123',
      role: 'participant',
    });
    applicant2 = await User.create({
      name: 'Applicant Two',
      email: 'app2.t3@example.com',
      password: 'password123',
      role: 'participant',
    });

    const now = Date.now();
    event = await Event.create({
      title: 'Team Cap Hack',
      description: 'Max 3 members per team',
      startDate: new Date(now - 3600000),
      submissionDeadline: new Date(now + 86400000),
      maxTeamSize: 3,
      createdBy: organizer._id,
    });

    team = await Team.create({
      name: 'Team Horizon',
      description: 'Original description',
      event: event._id,
      leader: leader._id,
      members: [leader._id, member._id],
      lookingForSkills: ['React'],
    });
  });

  describe('1. Discovery vs ?mine=true Authentication', () => {
    it('keeps GET /api/teams public while requiring auth for GET /api/teams?mine=true', async () => {
      await Team.create({
        name: 'Other Team',
        leader: applicant1._id,
        members: [applicant1._id],
      });

      const pubRes = await request(app).get('/api/teams');
      expect(pubRes.status).toBe(200);
      expect(pubRes.body.teams).toHaveLength(2);

      const unauthMine = await request(app).get('/api/teams?mine=true');
      expect(unauthMine.status).toBe(401);

      const authMine = await request(app)
        .get('/api/teams?mine=true')
        .set('Cookie', signCookieFor(member._id));
      expect(authMine.status).toBe(200);
      expect(authMine.body.teams).toHaveLength(1);
      expect(authMine.body.teams[0].name).toBe('Team Horizon');
    });
  });

  describe('2. Edit Team & Leave Team', () => {
    it('allows only leader/organizer to edit team details and persists changes', async () => {
      const forbidden = await request(app)
        .put(`/api/teams/${team._id}`)
        .set('Cookie', signCookieFor(member._id))
        .send({ name: 'Hijacked' });
      expect(forbidden.status).toBe(403);

      const okRes = await request(app)
        .put(`/api/teams/${team._id}`)
        .set('Cookie', signCookieFor(leader._id))
        .send({
          name: 'Team Horizon v2',
          description: 'Updated description',
          lookingForSkills: 'Node.js, MongoDB',
        });
      expect(okRes.status).toBe(200);
      expect(okRes.body.team.name).toBe('Team Horizon v2');
      expect(okRes.body.team.lookingForSkills).toEqual(['Node.js', 'MongoDB']);

      const saved = await Team.findById(team._id);
      expect(saved.name).toBe('Team Horizon v2');
    });

    it('lets ordinary members leave and blocks unauthorized or un-transferred leader leave', async () => {
      const outsiderLeave = await request(app)
        .post(`/api/teams/${team._id}/leave`)
        .set('Cookie', signCookieFor(applicant1._id));
      expect(outsiderLeave.status).toBe(403);

      const leaderLeave = await request(app)
        .post(`/api/teams/${team._id}/leave`)
        .set('Cookie', signCookieFor(leader._id));
      expect(leaderLeave.status).toBe(400);

      const task = await Task.create({
        title: 'Member task',
        team: team._id,
        assignedTo: member._id,
        createdBy: leader._id,
      });

      const memberLeave = await request(app)
        .post(`/api/teams/${team._id}/leave`)
        .set('Cookie', signCookieFor(member._id));
      expect(memberLeave.status).toBe(200);

      const updatedTeam = await Team.findById(team._id);
      expect(updatedTeam.members.map(String)).toEqual([String(leader._id)]);
      const updatedTask = await Task.findById(task._id);
      expect(updatedTask.assignedTo).toBeUndefined();
    });
  });

  describe('3. Transfer Leadership & Remove Member', () => {
    it('transfers leadership, updates user roles consistently, and allows former leader to leave', async () => {
      const forbiddenTransfer = await request(app)
        .post(`/api/teams/${team._id}/transfer`)
        .set('Cookie', signCookieFor(member._id))
        .send({ newLeaderId: String(member._id) });
      expect(forbiddenTransfer.status).toBe(403);

      const nonMemberTransfer = await request(app)
        .post(`/api/teams/${team._id}/transfer`)
        .set('Cookie', signCookieFor(leader._id))
        .send({ newLeaderId: String(applicant1._id) });
      expect(nonMemberTransfer.status).toBe(400);

      const okTransfer = await request(app)
        .post(`/api/teams/${team._id}/transfer`)
        .set('Cookie', signCookieFor(leader._id))
        .send({ newLeaderId: String(member._id) });
      expect(okTransfer.status).toBe(200);
      expect(String(okTransfer.body.team.leader._id)).toBe(String(member._id));

      const [newLeaderDoc, oldLeaderDoc] = await Promise.all([
        User.findById(member._id),
        User.findById(leader._id),
      ]);
      expect(newLeaderDoc.role).toBe('leader');
      expect(oldLeaderDoc.role).toBe('participant');

      // Former leader can now leave cleanly
      const leaveRes = await request(app)
        .post(`/api/teams/${team._id}/leave`)
        .set('Cookie', signCookieFor(leader._id));
      expect(leaveRes.status).toBe(200);
    });

    it('enforces member removal permissions and prevents removing the leader', async () => {
      const memberRemove = await request(app)
        .delete(`/api/teams/${team._id}/members/${member._id}`)
        .set('Cookie', signCookieFor(member._id));
      expect(memberRemove.status).toBe(403);

      const removeLeader = await request(app)
        .delete(`/api/teams/${team._id}/members/${leader._id}`)
        .set('Cookie', signCookieFor(organizer._id));
      expect(removeLeader.status).toBe(400);

      const removeOutsider = await request(app)
        .delete(`/api/teams/${team._id}/members/${applicant1._id}`)
        .set('Cookie', signCookieFor(leader._id));
      expect(removeOutsider.status).toBe(404);

      const okRemove = await request(app)
        .delete(`/api/teams/${team._id}/members/${member._id}`)
        .set('Cookie', signCookieFor(leader._id));
      expect(okRemove.status).toBe(200);
      expect(okRemove.body.team.members).toHaveLength(1);
    });
  });

  describe('4. Delete Team & Cascade Cleanup', () => {
    it('forbids member deletion and removes all team records + assets when leader deletes', async () => {
      const forbiddenDel = await request(app)
        .delete(`/api/teams/${team._id}`)
        .set('Cookie', signCookieFor(member._id));
      expect(forbiddenDel.status).toBe(403);

      await Task.create({ title: 'T', team: team._id, createdBy: leader._id });
      await Message.create({ team: team._id, sender: leader._id, text: 'hi' });
      await Meeting.create({ team: team._id, title: 'M', meetingCode: 'del123', host: leader._id });
      await Submission.create({
        team: team._id,
        event: event._id,
        title: 'S',
        description: 'D',
        githubUrl: 'https://github.com/example/s',
      });

      const tmpAsset = path.join(__dirname, '..', 'uploads', `team_del_${Date.now()}.png`);
      fs.mkdirSync(path.dirname(tmpAsset), { recursive: true });
      fs.writeFileSync(tmpAsset, VALID_PNG_BUFFER);
      await File.create({
        team: team._id,
        uploadedBy: leader._id,
        originalName: 'deck.png',
        fileCategory: 'image',
        mimeType: 'image/png',
        extension: '.png',
        size: VALID_PNG_BUFFER.length,
        url: '/api/files/y/download',
        storage: 'local',
        publicId: 'deck.png',
        localPath: tmpAsset,
      });

      const delRes = await request(app)
        .delete(`/api/teams/${team._id}`)
        .set('Cookie', signCookieFor(leader._id));
      expect(delRes.status).toBe(200);

      expect(await Team.findById(team._id)).toBeNull();
      expect(await Task.countDocuments({ team: team._id })).toBe(0);
      expect(await Message.countDocuments({ team: team._id })).toBe(0);
      expect(await Meeting.countDocuments({ team: team._id })).toBe(0);
      expect(await Submission.countDocuments({ team: team._id })).toBe(0);
      expect(await File.countDocuments({ team: team._id })).toBe(0);
      expect(fs.existsSync(tmpAsset)).toBe(false);

      const formerLeader = await User.findById(leader._id);
      expect(formerLeader.role).toBe('participant');
    });
  });

  describe('5. Join Requests, Duplicate Prevention & Concurrent Max Team Size', () => {
    it('prevents duplicate join requests and rejects unauthorized approval', async () => {
      const firstReq = await request(app)
        .post(`/api/teams/${team._id}/join`)
        .set('Cookie', signCookieFor(applicant1._id))
        .send({ message: 'I do React' });
      expect(firstReq.status).toBe(201);

      const dupReq = await request(app)
        .post(`/api/teams/${team._id}/join`)
        .set('Cookie', signCookieFor(applicant1._id))
        .send({ message: 'Again' });
      expect(dupReq.status).toBe(400);

      const memberReq = await request(app)
        .post(`/api/teams/${team._id}/join`)
        .set('Cookie', signCookieFor(member._id))
        .send({ message: 'Already in' });
      expect(memberReq.status).toBe(400);

      const unauthApprove = await request(app)
        .put(`/api/teams/${team._id}/requests/${applicant1._id}`)
        .set('Cookie', signCookieFor(member._id))
        .send({ action: 'accepted' });
      expect(unauthApprove.status).toBe(403);

      const rejectRes = await request(app)
        .put(`/api/teams/${team._id}/requests/${applicant1._id}`)
        .set('Cookie', signCookieFor(leader._id))
        .send({ action: 'rejected' });
      expect(rejectRes.status).toBe(200);
      expect(rejectRes.body.team.members).toHaveLength(2);
    });

    it('enforces Event.maxTeamSize atomically even under concurrent approvals', async () => {
      // Team currently has 2 members and maxTeamSize is 3 -> only 1 slot left
      await request(app)
        .post(`/api/teams/${team._id}/join`)
        .set('Cookie', signCookieFor(applicant1._id))
        .send({ message: 'App 1' });
      await request(app)
        .post(`/api/teams/${team._id}/join`)
        .set('Cookie', signCookieFor(applicant2._id))
        .send({ message: 'App 2' });

      const [res1, res2] = await Promise.all([
        request(app)
          .put(`/api/teams/${team._id}/requests/${applicant1._id}`)
          .set('Cookie', signCookieFor(leader._id))
          .send({ action: 'accepted' }),
        request(app)
          .put(`/api/teams/${team._id}/requests/${applicant2._id}`)
          .set('Cookie', signCookieFor(leader._id))
          .send({ action: 'accepted' }),
      ]);

      const statuses = [res1.status, res2.status].sort();
      expect(statuses[0]).toBe(200);
      expect([400, 409]).toContain(statuses[1]);

      const persistedTeam = await Team.findById(team._id);
      expect(persistedTeam.members).toHaveLength(3);

      // New join request when full is blocked immediately
      const applicant3 = await User.create({
        name: 'Applicant Three',
        email: 'app3.t3@example.com',
        password: 'password123',
      });
      const fullReq = await request(app)
        .post(`/api/teams/${team._id}/join`)
        .set('Cookie', signCookieFor(applicant3._id))
        .send({ message: 'Too late' });
      expect(fullReq.status).toBe(400);
    });
  });
});
