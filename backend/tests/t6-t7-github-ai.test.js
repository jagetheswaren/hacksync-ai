const fs = require('fs');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');

process.env.JWT_SECRET = 'test_jwt_secret_for_t6_t7_suite';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = '';
process.env.GEMINI_API_KEY = '';
process.env.AI_DAILY_QUOTA = '3';
process.env.GITHUB_TOKEN = 'test_server_gh_token';
process.env.GITHUB_CLIENT_ID = '';
process.env.GITHUB_CLIENT_SECRET = '';

const mockRepoGet = jest.fn();
const mockListCommits = jest.fn();
const mockListBranches = jest.fn();
const mockPullsList = jest.fn();
const mockListContributors = jest.fn();

jest.mock('@octokit/rest', () => ({
  Octokit: jest.fn().mockImplementation(() => ({
    repos: {
      get: mockRepoGet,
      listCommits: mockListCommits,
      listBranches: mockListBranches,
      listContributors: mockListContributors,
    },
    pulls: {
      list: mockPullsList,
    },
  })),
}));

const { app, server } = require('../server');
const githubRoutes = require('../routes/githubRoutes');
const User = require('../models/User');
const Team = require('../models/Team');
const AiLog = require('../models/AiLog');

function signCookieFor(userId) {
  const token = jwt.sign({ id: userId }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return `token=${token}`;
}

describe('T6 GitHub Integration & T7 Gemini AI Production Controls', () => {
  let mongoServer;
  let member;
  let outsider;
  let team;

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
    githubRoutes.clearRepoCache();
    mockRepoGet.mockReset();
    mockListCommits.mockReset();
    mockListBranches.mockReset();
    mockPullsList.mockReset();
    mockListContributors.mockReset();

    await Promise.all([User.deleteMany({}), Team.deleteMany({}), AiLog.deleteMany({})]);

    member = await User.create({
      name: 'GH Member',
      email: 'gh.member@example.com',
      password: 'password123',
      role: 'leader',
    });
    outsider = await User.create({
      name: 'GH Outsider',
      email: 'gh.outsider@example.com',
      password: 'password123',
    });
    team = await Team.create({
      name: 'Repo Team',
      leader: member._id,
      members: [member._id],
      githubRepo: 'https://github.com/hacksync/app-repo',
    });
  });

  describe('T6 GitHub Integration', () => {
    it('reports OAuth status honestly and returns 503 when OAuth creds are missing', async () => {
      const statusRes = await request(app)
        .get('/api/github/status')
        .set('Cookie', signCookieFor(member._id));
      expect(statusRes.status).toBe(200);
      expect(statusRes.body.oauthConfigured).toBe(false);
      expect(statusRes.body.connected).toBe(false);

      const oauthStart = await request(app)
        .get('/api/github/oauth/start')
        .set('Cookie', signCookieFor(member._id));
      expect(oauthStart.status).toBe(503);

      const discRes = await request(app)
        .delete('/api/github/disconnect')
        .set('Cookie', signCookieFor(member._id));
      expect(discRes.status).toBe(200);
    });

    it('fetches repo branches, commits, PRs, contributors for teamId and caches for 5 minutes', async () => {
      mockRepoGet.mockResolvedValue({
        data: {
          full_name: 'hacksync/app-repo',
          description: 'Team repo',
          stargazers_count: 15,
          forks_count: 3,
          open_issues_count: 2,
          default_branch: 'main',
          language: 'JavaScript',
          html_url: 'https://github.com/hacksync/app-repo',
          updated_at: '2026-12-01T00:00:00Z',
        },
      });
      mockListCommits.mockResolvedValue({
        data: [{ sha: '1234567890', commit: { message: 'feat: api', author: { name: 'Dev', date: '2026-12-01' } } }],
      });
      mockListBranches.mockResolvedValue({ data: [{ name: 'main', protected: true }] });
      mockPullsList.mockResolvedValue({
        data: [{ number: 7, title: 'Fix auth', state: 'open', user: { login: 'dev1' }, html_url: 'https://github.com/hacksync/app-repo/pull/7' }],
      });
      mockListContributors.mockResolvedValue({
        data: [{ login: 'dev1', contributions: 20, html_url: 'https://github.com/dev1' }],
      });

      // Outsider blocked from querying another team's teamId
      const outsiderRes = await request(app)
        .get(`/api/github/repos?teamId=${team._id}`)
        .set('Cookie', signCookieFor(outsider._id));
      expect(outsiderRes.status).toBe(403);

      // Member fetches full activity
      const firstRes = await request(app)
        .get(`/api/github/repos?teamId=${team._id}`)
        .set('Cookie', signCookieFor(member._id));
      expect(firstRes.status).toBe(200);
      expect(firstRes.body.cached).toBe(false);
      expect(firstRes.body.branches[0].name).toBe('main');
      expect(firstRes.body.pullRequests[0].number).toBe(7);
      expect(firstRes.body.contributors[0].login).toBe('dev1');
      expect(mockRepoGet).toHaveBeenCalledTimes(1);

      // Second call uses 5-minute cache without hitting GitHub API again
      const cachedRes = await request(app)
        .get(`/api/github/repos?teamId=${team._id}`)
        .set('Cookie', signCookieFor(member._id));
      expect(cachedRes.status).toBe(200);
      expect(cachedRes.body.cached).toBe(true);
      expect(mockRepoGet).toHaveBeenCalledTimes(1);
    });
  });

  describe('T7 Gemini AI Quotas, Tracking & Code Review', () => {
    it('tracks usage, runs code-review endpoint, and enforces daily quota (429)', async () => {
      const usageBefore = await request(app)
        .get('/api/ai/usage')
        .set('Cookie', signCookieFor(member._id));
      expect(usageBefore.status).toBe(200);
      expect(usageBefore.body.dailyLimit).toBe(3);
      expect(usageBefore.body.usedToday).toBe(0);

      // 3 allowed AI requests (quota = 3)
      const r1 = await request(app)
        .post('/api/ai/code-review')
        .set('Cookie', signCookieFor(member._id))
        .send({ language: 'JavaScript', code: 'const x = req.body.id;' });
      expect(r1.status).toBe(200);
      expect(r1.body.review.rating).toBeDefined();

      const r2 = await request(app)
        .post('/api/ai/chat')
        .set('Cookie', signCookieFor(member._id))
        .send({ message: 'How should we scope our MVP?' });
      expect(r2.status).toBe(200);

      const r3 = await request(app)
        .post('/api/ai/analyzer')
        .set('Cookie', signCookieFor(member._id))
        .send({ idea: 'Smart campus finder' });
      expect(r3.status).toBe(200);

      // 4th request exceeds daily quota -> 429
      const r4 = await request(app)
        .post('/api/ai/chat')
        .set('Cookie', signCookieFor(member._id))
        .send({ message: 'One more request' });
      expect(r4.status).toBe(429);

      const usageAfter = await request(app)
        .get('/api/ai/usage')
        .set('Cookie', signCookieFor(member._id));
      expect(usageAfter.body.usedToday).toBe(3);
      expect(usageAfter.body.remaining).toBe(0);
    });
  });
});
