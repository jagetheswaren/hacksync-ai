const fs = require('fs');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { io: ioClient } = require('socket.io-client');

process.env.JWT_SECRET = 'test_jwt_secret_for_t4_notifications_suite';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = '';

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
const { createNotification } = require('../services/notificationService');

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

describe('T4 Real-Time Notification System', () => {
  let mongoServer;
  let baseUrl;
  let organizer;
  let judge;
  let leader;
  let member;
  let outsider;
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
      Event.deleteMany({}),
      Team.deleteMany({}),
      Notification.deleteMany({}),
    ]);

    organizer = await User.create({
      name: 'Organizer T4',
      email: 'org.t4@example.com',
      password: 'password123',
      role: 'organizer',
    });
    judge = await User.create({
      name: 'Judge T4',
      email: 'judge.t4@example.com',
      password: 'password123',
      role: 'judge',
    });
    leader = await User.create({
      name: 'Leader T4',
      email: 'leader.t4@example.com',
      password: 'password123',
      role: 'leader',
    });
    member = await User.create({
      name: 'Member T4',
      email: 'member.t4@example.com',
      password: 'password123',
      role: 'participant',
    });
    outsider = await User.create({
      name: 'Outsider T4',
      email: 'outsider.t4@example.com',
      password: 'password123',
      role: 'participant',
    });

    const now = Date.now();
    event = await Event.create({
      title: 'HackSync Live Cup',
      description: 'Notifications test event',
      startDate: new Date(now - 3600000),
      submissionDeadline: new Date(now + 86400000),
      maxTeamSize: 4,
      judges: [judge._id],
      createdBy: organizer._id,
    });

    team = await Team.create({
      name: 'Team Pulse',
      description: 'Testing notifications',
      event: event._id,
      leader: leader._id,
      members: [leader._id, member._id],
    });
  });

  describe('1. Controller Integration & Persistence', () => {
    it('creates persisted notifications for join request, accept/reject, removal, leadership transfer, task, event, meeting, submission & score', async () => {
      // Join request -> notifies leader
      await request(app)
        .post(`/api/teams/${team._id}/join`)
        .set('Cookie', signCookieFor(outsider._id))
        .send({ message: 'Can I join?' })
        .expect(201);

      let leaderNotifs = await Notification.find({ user: leader._id });
      expect(leaderNotifs.some((n) => n.type === 'join_request')).toBe(true);

      // Accept join request -> notifies outsider
      await request(app)
        .put(`/api/teams/${team._id}/requests/${outsider._id}`)
        .set('Cookie', signCookieFor(leader._id))
        .send({ action: 'accepted' })
        .expect(200);

      let outsiderNotifs = await Notification.find({ user: outsider._id });
      expect(outsiderNotifs.some((n) => n.type === 'join_accepted')).toBe(true);

      // Remove member -> notifies outsider
      await request(app)
        .delete(`/api/teams/${team._id}/members/${outsider._id}`)
        .set('Cookie', signCookieFor(leader._id))
        .expect(200);

      outsiderNotifs = await Notification.find({ user: outsider._id });
      expect(outsiderNotifs.some((n) => n.type === 'member_removed')).toBe(true);

      // Transfer leadership -> notifies member
      await request(app)
        .post(`/api/teams/${team._id}/transfer`)
        .set('Cookie', signCookieFor(leader._id))
        .send({ newLeaderId: String(member._id) })
        .expect(200);

      let memberNotifs = await Notification.find({ user: member._id });
      expect(memberNotifs.some((n) => n.type === 'leadership_transferred')).toBe(true);

      // Assign task -> notifies leader (now ordinary member)
      await request(app)
        .post('/api/tasks')
        .set('Cookie', signCookieFor(member._id))
        .send({ title: 'Build alerts', team: String(team._id), assignedTo: String(leader._id) })
        .expect(201);

      leaderNotifs = await Notification.find({ user: leader._id });
      expect(leaderNotifs.some((n) => n.type === 'task_assigned')).toBe(true);

      // Event register -> notifies registrant without duplicate on repeat
      await request(app)
        .post(`/api/events/${event._id}/register`)
        .set('Cookie', signCookieFor(outsider._id))
        .expect(200);
      await request(app)
        .post(`/api/events/${event._id}/register`)
        .set('Cookie', signCookieFor(outsider._id))
        .expect(200);

      const regNotifs = await Notification.find({ user: outsider._id, type: 'event_registered' });
      expect(regNotifs).toHaveLength(1);

      // Meeting started -> notifies other team members
      await request(app)
        .post('/api/meetings')
        .set('Cookie', signCookieFor(member._id))
        .send({ team: String(team._id), title: 'Demo Prep' })
        .expect(201);

      leaderNotifs = await Notification.find({ user: leader._id });
      expect(leaderNotifs.some((n) => n.type === 'meeting_started')).toBe(true);

      // Submission created & scored -> notifies team members
      const subRes = await request(app)
        .post('/api/submissions')
        .set('Cookie', signCookieFor(member._id))
        .send({
          team: String(team._id),
          event: String(event._id),
          title: 'Pulse Project',
          description: 'Real-time notifications',
          githubUrl: 'https://github.com/example/pulse',
        })
        .expect(201);

      leaderNotifs = await Notification.find({ user: leader._id });
      expect(leaderNotifs.some((n) => n.type === 'submission_created')).toBe(true);

      await request(app)
        .put(`/api/submissions/${subRes.body.submission._id}/score`)
        .set('Cookie', signCookieFor(judge._id))
        .send({ criteriaScores: { innovation: 22, technical: 23, design: 21, impact: 24 } })
        .expect(200);

      memberNotifs = await Notification.find({ user: member._id });
      expect(memberNotifs.some((n) => n.type === 'submission_scored')).toBe(true);
    });

    it('prevents duplicate unread notifications with the same dedupeKey', async () => {
      await createNotification({
        userId: leader._id,
        actorId: outsider._id,
        type: 'join_request',
        title: 'Join req',
        message: 'First',
        dedupeKey: 'dup:key:1',
      });
      await createNotification({
        userId: leader._id,
        actorId: outsider._id,
        type: 'join_request',
        title: 'Join req',
        message: 'Second duplicate',
        dedupeKey: 'dup:key:1',
      });

      const list = await Notification.find({ user: leader._id, dedupeKey: 'dup:key:1' });
      expect(list).toHaveLength(1);
    });
  });

  describe('2. Pagination, Unread Count, Read/Delete & Authorization', () => {
    it('supports pagination, unread count, mark-read, mark-all-read, and delete', async () => {
      for (let i = 1; i <= 5; i++) {
        await Notification.create({
          user: member._id,
          title: `Alert ${i}`,
          message: `Message ${i}`,
          read: i <= 2,
        });
      }

      const page1 = await request(app)
        .get('/api/notifications?page=1&limit=3')
        .set('Cookie', signCookieFor(member._id));
      expect(page1.status).toBe(200);
      expect(page1.body.notifications).toHaveLength(3);
      expect(page1.body.unreadCount).toBe(3);
      expect(page1.body.pagination).toEqual({ page: 1, limit: 3, total: 5, hasMore: true });

      const page2 = await request(app)
        .get('/api/notifications?page=2&limit=3')
        .set('Cookie', signCookieFor(member._id));
      expect(page2.status).toBe(200);
      expect(page2.body.notifications).toHaveLength(2);
      expect(page2.body.pagination.hasMore).toBe(false);

      const countRes = await request(app)
        .get('/api/notifications/unread-count')
        .set('Cookie', signCookieFor(member._id));
      expect(countRes.status).toBe(200);
      expect(countRes.body.unreadCount).toBe(3);

      const unreadNotif = await Notification.findOne({ user: member._id, read: false });
      const markOne = await request(app)
        .put(`/api/notifications/${unreadNotif._id}/read`)
        .set('Cookie', signCookieFor(member._id));
      expect(markOne.status).toBe(200);
      expect(markOne.body.notification.read).toBe(true);
      expect(markOne.body.unreadCount).toBe(2);

      const markAll = await request(app)
        .put('/api/notifications/read-all')
        .set('Cookie', signCookieFor(member._id));
      expect(markAll.status).toBe(200);
      expect(markAll.body.unreadCount).toBe(0);

      const delRes = await request(app)
        .delete(`/api/notifications/${unreadNotif._id}`)
        .set('Cookie', signCookieFor(member._id));
      expect(delRes.status).toBe(200);
      expect(await Notification.findById(unreadNotif._id)).toBeNull();
    });

    it('enforces recipient isolation, auth, invalid IDs, and DB failure handling', async () => {
      const target = await Notification.create({
        user: leader._id,
        title: 'Private alert',
        message: 'Only for leader',
      });

      const unauth = await request(app).get('/api/notifications');
      expect(unauth.status).toBe(401);

      const badId = await request(app)
        .put('/api/notifications/not-an-id/read')
        .set('Cookie', signCookieFor(leader._id));
      expect(badId.status).toBe(400);

      const notFound = await request(app)
        .delete(`/api/notifications/${new mongoose.Types.ObjectId()}`)
        .set('Cookie', signCookieFor(leader._id));
      expect(notFound.status).toBe(404);

      const otherRead = await request(app)
        .put(`/api/notifications/${target._id}/read`)
        .set('Cookie', signCookieFor(outsider._id));
      expect(otherRead.status).toBe(403);

      const otherDel = await request(app)
        .delete(`/api/notifications/${target._id}`)
        .set('Cookie', signCookieFor(outsider._id));
      expect(otherDel.status).toBe(403);

      const stillExists = await Notification.findById(target._id);
      expect(stillExists.read).toBe(false);

      // Graceful DB error handling in service & route
      const spyCreate = jest.spyOn(Notification, 'create').mockRejectedValueOnce(new Error('DB write error'));
      const failedService = await createNotification({
        userId: leader._id,
        title: 'Fail safe',
        message: 'Should not throw',
      });
      expect(failedService).toBeNull();
      spyCreate.mockRestore();

      const spyFind = jest.spyOn(Notification, 'find').mockImplementationOnce(() => {
        throw new Error('Simulated DB read failure');
      });
      const dbErrRes = await request(app)
        .get('/api/notifications')
        .set('Cookie', signCookieFor(leader._id));
      expect(dbErrRes.status).toBe(500);
      spyFind.mockRestore();
    });
  });

  describe('3. Socket.IO Recipient Isolation & Offline Persistence', () => {
    it('pushes real-time notifications only to the recipient room and persists missed alerts for offline users', async () => {
      const leaderSock = await connectSocket(baseUrl, leader._id);
      const outsiderSock = await connectSocket(baseUrl, outsider._id);

      try {
        const leaderEvents = [];
        const outsiderEvents = [];
        leaderSock.on('notification:new', (p) => leaderEvents.push(p));
        outsiderSock.on('notification:new', (p) => outsiderEvents.push(p));

        // Outsider sends join request -> ONLY leaderSock receives socket event
        await request(app)
          .post(`/api/teams/${team._id}/join`)
          .set('Cookie', signCookieFor(outsider._id))
          .send({ message: 'Live push test' })
          .expect(201);

        await new Promise((r) => setTimeout(r, 100));
        expect(leaderEvents).toHaveLength(1);
        expect(leaderEvents[0].notification.type).toBe('join_request');
        expect(outsiderEvents).toHaveLength(0);

        // Disconnect outsiderSock so outsider is offline when leader rejects request
        outsiderSock.disconnect();
        await new Promise((r) => setTimeout(r, 60));

        await request(app)
          .put(`/api/teams/${team._id}/requests/${outsider._id}`)
          .set('Cookie', signCookieFor(leader._id))
          .send({ action: 'rejected' })
          .expect(200);

        // Reconnect / fetch from API -> offline notification persisted in MongoDB
        const reconnectedSock = await connectSocket(baseUrl, outsider._id);
        reconnectedSock.disconnect();

        const apiRes = await request(app)
          .get('/api/notifications')
          .set('Cookie', signCookieFor(outsider._id));
        expect(apiRes.status).toBe(200);
        expect(apiRes.body.unreadCount).toBe(1);
        expect(apiRes.body.notifications[0].type).toBe('join_rejected');
      } finally {
        leaderSock.disconnect();
        if (outsiderSock.connected) outsiderSock.disconnect();
      }
    });
  });
});
