const fs = require('fs');
const mongoose = require('mongoose');
const request = require('supertest');
const jwt = require('jsonwebtoken');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { io: ioClient } = require('socket.io-client');

process.env.JWT_SECRET = 'test_jwt_secret_for_t1_security_suite';
process.env.GITHUB_TOKEN = 'test_private_github_token_never_leak';
process.env.NODE_ENV = 'test';
process.env.MONGO_URI = '';

const octokitInstances = [];

jest.mock('@octokit/rest', () => {
  return {
    Octokit: jest.fn().mockImplementation((opts = {}) => {
      octokitInstances.push(opts);
      return {
        repos: {
          get: jest.fn(async ({ owner, repo }) => {
            if (owner === 'otherorg' && repo === 'secret-private') {
              if (!opts.auth) {
                const err = new Error('Not Found');
                err.status = 404;
                throw err;
              }
              return {
                data: {
                  full_name: `${owner}/${repo}`,
                  description: 'Should not be reachable without team ownership',
                  stargazers_count: 99,
                  forks_count: 1,
                  language: 'JavaScript',
                  html_url: `https://github.com/${owner}/${repo}`,
                },
              };
            }
            if (owner === 'teamorg' && repo === 'team-private-repo' && !opts.auth) {
              const err = new Error('Not Found');
              err.status = 404;
              throw err;
            }
            return {
              data: {
                full_name: `${owner}/${repo}`,
                description: 'Mocked repository',
                stargazers_count: 42,
                forks_count: 7,
                language: 'TypeScript',
                html_url: `https://github.com/${owner}/${repo}`,
              },
            };
          }),
          listCommits: jest.fn(async () => ({
            data: [
              {
                sha: 'abcdef1234567890',
                commit: {
                  message: 'feat: initial commit',
                  author: { name: 'Dev', date: '2026-12-01T00:00:00Z' },
                },
              },
            ],
          })),
        },
      };
    }),
  };
});

const { app, server } = require('../server');
const User = require('../models/User');
const Team = require('../models/Team');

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

describe('T1 Security Fixes', () => {
  let mongoServer;
  let leader;
  let member;
  let outsider;
  let organizer;
  let team;
  let baseUrl;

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
    octokitInstances.length = 0;
    await Promise.all([User.deleteMany({}), Team.deleteMany({})]);

    leader = await User.create({
      name: 'Team Leader',
      email: 'leader.secret@example.com',
      password: 'password123',
      role: 'leader',
      skills: ['Node.js'],
    });
    member = await User.create({
      name: 'Team Member',
      email: 'member.secret@example.com',
      password: 'password123',
      role: 'participant',
      skills: ['React'],
    });
    outsider = await User.create({
      name: 'Outsider User',
      email: 'outsider.secret@example.com',
      password: 'password123',
      role: 'participant',
      skills: ['Python'],
    });
    organizer = await User.create({
      name: 'Event Organizer',
      email: 'organizer.secret@example.com',
      password: 'password123',
      role: 'organizer',
    });

    team = await Team.create({
      name: 'Alpha Sec',
      description: 'Security test team',
      leader: leader._id,
      members: [leader._id, member._id],
      lookingForSkills: ['React'],
      githubRepo: 'https://github.com/teamorg/team-private-repo.git',
      joinRequests: [
        {
          user: outsider._id,
          message: 'Please let me join',
          status: 'pending',
        },
      ],
    });
  });

  describe('1. Public & Private Team Email Privacy', () => {
    it('unauthenticated GET /api/teams returns no email fields anywhere', async () => {
      const res = await request(app).get('/api/teams');
      expect(res.status).toBe(200);
      expect(res.body.teams).toHaveLength(1);

      const t = res.body.teams[0];
      expect(t.leader.name).toBe('Team Leader');
      expect(t.leader.email).toBeUndefined();
      t.members.forEach((m) => {
        expect(m.email).toBeUndefined();
      });
      expect(JSON.stringify(res.body)).not.toContain('@example.com');
    });

    it('authenticated non-member GET /api/teams/:id hides emails and joinRequests', async () => {
      const res = await request(app)
        .get(`/api/teams/${team._id}`)
        .set('Cookie', signCookieFor(outsider._id));

      expect(res.status).toBe(200);
      expect(res.body.team.leader.email).toBeUndefined();
      res.body.team.members.forEach((m) => {
        expect(m.email).toBeUndefined();
      });
      expect(res.body.team.joinRequests).toBeUndefined();
      expect(JSON.stringify(res.body)).not.toContain('@example.com');
    });

    it('team member and organizer GET /api/teams/:id include authorized email fields', async () => {
      const memberRes = await request(app)
        .get(`/api/teams/${team._id}`)
        .set('Cookie', signCookieFor(member._id));

      expect(memberRes.status).toBe(200);
      expect(memberRes.body.team.leader.email).toBe('leader.secret@example.com');
      expect(memberRes.body.team.members.map((m) => m.email)).toEqual(
        expect.arrayContaining(['leader.secret@example.com', 'member.secret@example.com'])
      );

      const orgRes = await request(app)
        .get(`/api/teams/${team._id}`)
        .set('Cookie', signCookieFor(organizer._id));

      expect(orgRes.status).toBe(200);
      expect(orgRes.body.team.leader.email).toBe('leader.secret@example.com');
      expect(orgRes.body.team.joinRequests[0].user.email).toBe('outsider.secret@example.com');
    });
  });

  describe('2. Whiteboard Socket.IO Membership, Validation & Rate Limiting', () => {
    it('blocks non-members from drawing into another team room', async () => {
      const memberSock = await connectSocket(baseUrl, member._id);
      const outsiderSock = await connectSocket(baseUrl, outsider._id);

      try {
        memberSock.emit('team:join', String(team._id));
        outsiderSock.emit('team:join', String(team._id));
        await new Promise((r) => setTimeout(r, 100));

        let receivedByMember = false;
        memberSock.on('whiteboard:draw', () => {
          receivedByMember = true;
        });

        const ack = await new Promise((resolve) => {
          outsiderSock.emit(
            'whiteboard:draw',
            { teamId: String(team._id), stroke: { x: 50, y: 60 } },
            resolve
          );
        });

        await new Promise((r) => setTimeout(r, 80));
        expect(ack.ok).toBe(false);
        expect(receivedByMember).toBe(false);
      } finally {
        memberSock.disconnect();
        outsiderSock.disconnect();
      }
    });

    it('validates stroke bounds/payload size and rate-limits flooded strokes', async () => {
      const leaderSock = await connectSocket(baseUrl, leader._id);
      const memberSock = await connectSocket(baseUrl, member._id);

      try {
        leaderSock.emit('team:join', String(team._id));
        memberSock.emit('team:join', String(team._id));
        await new Promise((r) => setTimeout(r, 100));

        const received = [];
        memberSock.on('whiteboard:draw', (stroke) => received.push(stroke));

        // Out-of-bounds rejected
        const badCoordAck = await new Promise((resolve) => {
          leaderSock.emit(
            'whiteboard:draw',
            { teamId: String(team._id), stroke: { x: 99999, y: 10 } },
            resolve
          );
        });
        expect(badCoordAck.ok).toBe(false);

        // Oversized payload rejected
        const oversizedAck = await new Promise((resolve) => {
          leaderSock.emit(
            'whiteboard:draw',
            { teamId: String(team._id), stroke: { x: 10, y: 10, extra: 'a'.repeat(300) } },
            resolve
          );
        });
        expect(oversizedAck.ok).toBe(false);

        // Valid stroke accepted and broadcast
        const okAck = await new Promise((resolve) => {
          leaderSock.emit(
            'whiteboard:draw',
            { teamId: String(team._id), stroke: { x: 120.4, y: 80.2 } },
            resolve
          );
        });
        await new Promise((r) => setTimeout(r, 60));
        expect(okAck.ok).toBe(true);
        expect(received).toEqual([{ x: 120, y: 80 }]);

        // Flood > 60 strokes in <1s -> excess dropped with rate-limit ack
        const floodAcks = await Promise.all(
          Array.from({ length: 65 }, (_, i) =>
            new Promise((resolve) => {
              leaderSock.emit(
                'whiteboard:draw',
                { teamId: String(team._id), stroke: { x: i, y: i } },
                resolve
              );
            })
          )
        );
        expect(floodAcks.some((a) => a.ok === false && /rate limit/i.test(a.message))).toBe(true);
      } finally {
        leaderSock.disconnect();
        memberSock.disconnect();
      }
    });
  });

  describe('3. Trust Proxy & X-Forwarded-For Client IP Resolution', () => {
    it('sets trust proxy to 1 and rate limits per X-Forwarded-For client IP', async () => {
      expect(app.get('trust proxy')).toBe(1);

      // Exhaust authLimiter (30 reqs) for proxied client IP 198.51.100.10 (1 proxy hop)
      for (let i = 0; i < 30; i++) {
        const res = await request(app)
          .post('/api/auth/login')
          .set('X-Forwarded-For', '198.51.100.10')
          .send({ email: 'nobody@example.com', password: 'wrongpassword' });
        expect(res.status).toBe(401);
      }

      // 31st request from same forwarded IP hits rate limit (429), even if client prepends a spoofed IP
      const limitedRes = await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', '203.0.113.77, 198.51.100.10')
        .send({ email: 'nobody@example.com', password: 'wrongpassword' });
      expect(limitedRes.status).toBe(429);

      // Different forwarded client IP behind the proxy is NOT blocked
      const otherClientRes = await request(app)
        .post('/api/auth/login')
        .set('X-Forwarded-For', '198.51.100.99')
        .send({ email: 'nobody@example.com', password: 'wrongpassword' });
      expect(otherClientRes.status).toBe(401);
    });
  });

  describe('4. GitHub Proxy Ownership & Input Validation', () => {
    it('rejects invalid owner or repo formats with 400', async () => {
      const res = await request(app)
        .get('/api/github/repos?owner=../etc&repo=passwd')
        .set('Cookie', signCookieFor(member._id));

      expect(res.status).toBe(400);
      expect(octokitInstances).toHaveLength(0);
    });

    it('never passes GITHUB_TOKEN for unrelated repos and returns 404 for unrelated private repos', async () => {
      const res = await request(app)
        .get('/api/github/repos?owner=otherorg&repo=secret-private')
        .set('Cookie', signCookieFor(outsider._id));

      expect(res.status).toBe(404);
      expect(octokitInstances).toHaveLength(1);
      expect(octokitInstances[0].auth).toBeUndefined();
    });

    it('allows unrelated public repos without using GITHUB_TOKEN', async () => {
      const res = await request(app)
        .get('/api/github/repos?owner=vercel&repo=next.js')
        .set('Cookie', signCookieFor(outsider._id));

      expect(res.status).toBe(200);
      expect(res.body.isTeamRepo).toBe(false);
      expect(res.body.configuredToken).toBe(false);
      expect(octokitInstances[0].auth).toBeUndefined();
      expect(res.body.repository.fullName).toBe('vercel/next.js');
    });

    it('uses GITHUB_TOKEN only when a team member queries their own linked team repo', async () => {
      const memberRes = await request(app)
        .get('/api/github/repos?owner=teamorg&repo=team-private-repo')
        .set('Cookie', signCookieFor(member._id));

      expect(memberRes.status).toBe(200);
      expect(memberRes.body.isTeamRepo).toBe(true);
      expect(memberRes.body.configuredToken).toBe(true);
      expect(octokitInstances[0].auth).toBe(process.env.GITHUB_TOKEN);

      // Outsider querying the same team's private repo does NOT get GITHUB_TOKEN -> 404
      const outsiderRes = await request(app)
        .get('/api/github/repos?owner=teamorg&repo=team-private-repo')
        .set('Cookie', signCookieFor(outsider._id));

      expect(outsiderRes.status).toBe(404);
      expect(octokitInstances[1].auth).toBeUndefined();
    });
  });
});
