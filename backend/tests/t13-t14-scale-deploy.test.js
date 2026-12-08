const fs = require('fs');
const { execFileSync } = require('child_process');
const path = require('path');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_for_t13_t14_suite';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = '';

jest.mock('@octokit/rest', () => ({
  Octokit: jest.fn().mockImplementation(() => ({
    repos: { get: jest.fn(), listCommits: jest.fn() },
  })),
}));

const { app, server } = require('../server');
const User = require('../models/User');
const Team = require('../models/Team');
const Event = require('../models/Event');
const Message = require('../models/Message');
const { scrubSensitiveFields } = require('../services/monitoring');

function signCookieFor(userId) {
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return `token=${token}`;
}

describe('T13 Pagination, Search & T14 Production Guards', () => {
  let mongoServer;
  let leader;
  let organizer;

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
    await Promise.all([User.deleteMany({}), Team.deleteMany({}), Event.deleteMany({}), Message.deleteMany({})]);
    organizer = await User.create({ name: 'Org', email: 'org.t13@example.com', password: 'password123', role: 'organizer' });
    leader = await User.create({ name: 'Lead', email: 'lead.t13@example.com', password: 'password123', role: 'leader' });
  });

  it('paginates and searches teams, events, and cursor-pages chat messages', async () => {
    await Promise.all([
      Team.create({ name: 'Alpha Squad', leader: leader._id, members: [leader._id] }),
      Team.create({ name: 'Beta Squad', leader: leader._id, members: [leader._id] }),
      Team.create({ name: 'Gamma Builders', leader: leader._id, members: [leader._id] }),
    ]);

    const page1 = await request(app).get('/api/teams?page=1&limit=2');
    expect(page1.status).toBe(200);
    expect(page1.body.teams).toHaveLength(2);
    expect(page1.body.pagination).toEqual({ page: 1, limit: 2, total: 3, hasMore: true });

    const searchRes = await request(app).get('/api/teams?search=Gamma');
    expect(searchRes.status).toBe(200);
    expect(searchRes.body.teams).toHaveLength(1);
    expect(searchRes.body.teams[0].name).toBe('Gamma Builders');

    await Event.create({
      title: 'AI Sprint',
      description: 'AI track',
      startDate: new Date(),
      submissionDeadline: new Date(Date.now() + 86400000),
      createdBy: organizer._id,
    });
    const evSearch = await request(app).get('/api/events?search=Sprint');
    expect(evSearch.status).toBe(200);
    expect(evSearch.body.events).toHaveLength(1);

    const team = await Team.findOne({ name: 'Alpha Squad' });
    for (let i = 1; i <= 4; i++) {
      await Message.create({ team: team._id, channel: 'general', sender: leader._id, text: `msg ${i}` });
      await new Promise((r) => setTimeout(r, 10));
    }

    const chatPage1 = await request(app)
      .get(`/api/chat/${team._id}?channel=general&limit=2`)
      .set('Cookie', signCookieFor(leader._id));
    expect(chatPage1.status).toBe(200);
    expect(chatPage1.body.messages).toHaveLength(2);
    expect(chatPage1.body.hasMore).toBe(true);
  });

  it('scrubs sensitive fields for Sentry and blocks seed.js in production', () => {
    const scrubbed = scrubSensitiveFields({
      password: 'secret-password',
      cookie: 'token=abc',
      nested: { apiKey: '12345', header: 'Bearer topsecret' },
      safe: 'ok',
    });
    expect(scrubbed.password).toBe('[REDACTED]');
    expect(scrubbed.cookie).toBe('[REDACTED]');
    expect(scrubbed.nested.apiKey).toBe('[REDACTED]');
    expect(scrubbed.nested.header).toBe('Bearer [REDACTED]');
    expect(scrubbed.safe).toBe('ok');

    const { getPrimaryClientUrl } = require('../utils/validation');
    expect(getPrimaryClientUrl('https://hacksync.vercel.app/, https://jagetheswaren.github.io')).toBe(
      'https://hacksync.vercel.app'
    );

    let exitCode = 0;
    try {
      execFileSync(process.execPath, [path.join(__dirname, '..', 'utils', 'seed.js')], {
        env: { ...process.env, NODE_ENV: 'production' },
        stdio: 'pipe',
      });
    } catch (err) {
      exitCode = err.status;
    }
    expect(exitCode).toBe(1);
  });
});
