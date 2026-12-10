const crypto = require('crypto');
const router = require('express').Router();
const { Octokit } = require('@octokit/rest');
const { z } = require('zod');
const { protect } = require('../middleware/auth');
const Team = require('../models/Team');
const User = require('../models/User');
const { isValidObjectId, getPrimaryClientUrl } = require('../utils/validation');

const OWNER_REGEX = /^[a-zA-Z0-9](?:[a-zA-Z0-9]|-(?=[a-zA-Z0-9])){0,38}$/;
const REPO_REGEX = /^[a-zA-Z0-9._-]{1,100}$/;
const CACHE_TTL_MS = 5 * 60 * 1000;
const repoCache = new Map();

const githubQuerySchema = z.object({
  owner: z
    .string({ required_error: 'owner and repo query parameters are required.' })
    .trim()
    .regex(OWNER_REGEX, 'Invalid GitHub owner format.'),
  repo: z
    .string({ required_error: 'owner and repo query parameters are required.' })
    .trim()
    .regex(REPO_REGEX, 'Invalid GitHub repository name.')
    .refine((val) => val !== '.' && val !== '..' && !val.includes('..'), {
      message: 'Invalid GitHub repository name.',
    }),
});

function extractOwnerRepo(repoUrl) {
  if (!repoUrl || typeof repoUrl !== 'string') return null;
  const match = repoUrl
    .trim()
    .match(/^https?:\/\/(?:www\.)?github\.com\/([^/\s?#]+)\/([^/\s?#]+?)(?:\.git)?\/?(?:[?#].*)?$/i);
  if (!match) return null;
  return { owner: match[1].toLowerCase(), repo: match[2].toLowerCase() };
}

function getCryptoKey() {
  return crypto.createHash('sha256').update(process.env.JWT_SECRET || 'fallback-dev-key').digest();
}

function encryptToken(token) {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', getCryptoKey(), iv);
  const encrypted = Buffer.concat([cipher.update(String(token), 'utf8'), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`;
}

function decryptToken(payload) {
  if (!payload || typeof payload !== 'string' || !payload.includes(':')) return '';
  try {
    const [ivHex, tagHex, encHex] = payload.split(':');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getCryptoKey(), Buffer.from(ivHex, 'hex'));
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([decipher.update(Buffer.from(encHex, 'hex')), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
}

function oauthCookieOpts() {
  const isProd = process.env.NODE_ENV === 'production';
  const cookieDomain = (process.env.COOKIE_DOMAIN || '').trim();
  if (isProd && cookieDomain) {
    return { httpOnly: true, secure: true, sameSite: 'lax', domain: cookieDomain };
  }
  return { httpOnly: true, secure: isProd, sameSite: isProd ? 'none' : 'lax' };
}

router.get('/status', protect, (req, res) => {
  const oauthConfigured = Boolean(
    (process.env.GITHUB_CLIENT_ID || '').trim() &&
      (process.env.GITHUB_CLIENT_SECRET || '').trim()
  );
  res.json({
    oauthConfigured,
    connected: Boolean(req.user.githubUsername),
    githubUsername: req.user.githubUsername || '',
  });
});

router.get('/oauth/start', protect, (req, res) => {
  const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
  const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
  if (!clientId || !clientSecret) {
    return res.status(503).json({
      message: 'GitHub OAuth is not configured on the server (GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET missing).',
    });
  }

  const state = crypto.randomBytes(24).toString('hex');
  res.cookie('github_oauth_state', state, { ...oauthCookieOpts(), maxAge: 10 * 60 * 1000 });

  const redirectUri =
    process.env.GITHUB_CALLBACK_URL ||
    `${req.protocol}://${req.get('host')}/api/github/oauth/callback`;
  const authUrl = `https://github.com/login/oauth/authorize?client_id=${encodeURIComponent(
    clientId
  )}&redirect_uri=${encodeURIComponent(redirectUri)}&scope=${encodeURIComponent(
    'read:user repo'
  )}&state=${encodeURIComponent(state)}`;

  res.json({ authUrl });
});

router.get('/oauth/callback', protect, async (req, res, next) => {
  try {
    const clientId = (process.env.GITHUB_CLIENT_ID || '').trim();
    const clientSecret = (process.env.GITHUB_CLIENT_SECRET || '').trim();
    if (!clientId || !clientSecret) {
      return res.status(503).json({ message: 'GitHub OAuth is not configured on the server.' });
    }

    const { code, state } = req.query;
    const savedState = req.cookies?.github_oauth_state;
    res.clearCookie('github_oauth_state', oauthCookieOpts());

    if (!code || !state || !savedState || state !== savedState) {
      return res.status(400).json({ message: 'Invalid GitHub OAuth state or authorization code.' });
    }

    const redirectUri =
      process.env.GITHUB_CALLBACK_URL ||
      `${req.protocol}://${req.get('host')}/api/github/oauth/callback`;
    const tokenRes = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({
        client_id: clientId,
        client_secret: clientSecret,
        code: String(code),
        redirect_uri: redirectUri,
      }),
    });
    const tokenJson = await tokenRes.json();
    if (!tokenRes.ok || !tokenJson.access_token) {
      return res.status(400).json({ message: tokenJson.error_description || 'Failed to exchange GitHub OAuth code.' });
    }

    const octokit = new Octokit({ auth: tokenJson.access_token });
    const { data: ghUser } = await octokit.users.getAuthenticated();

    await User.findByIdAndUpdate(req.user._id, {
      githubUsername: ghUser.login,
      githubAccessToken: encryptToken(tokenJson.access_token),
    });

    const clientBase = getPrimaryClientUrl();
    res.redirect(`${clientBase}/profile?github=connected`);
  } catch (err) {
    next(err);
  }
});

router.delete('/disconnect', protect, async (req, res, next) => {
  try {
    await User.findByIdAndUpdate(req.user._id, {
      githubUsername: '',
      githubAccessToken: '',
    });
    res.json({ message: 'GitHub account disconnected.', connected: false });
  } catch (err) {
    next(err);
  }
});

router.get('/repos', protect, async (req, res, next) => {
  try {
    let rawOwner = req.query.owner;
    let rawRepo = req.query.repo;
    let linkedByTeam = false;

    if (req.query.teamId) {
      if (!isValidObjectId(String(req.query.teamId))) {
        return res.status(400).json({ message: 'Invalid team ID format.' });
      }
      const team = await Team.findById(req.query.teamId).select('members githubRepo');
      if (!team) return res.status(404).json({ message: 'Team not found.' });
      const isMember = team.members.some((m) => String(m) === String(req.user._id));
      if (!isMember && req.user.role !== 'organizer') {
        return res.status(403).json({ message: 'Access denied. Only team members can inspect team repository activity.' });
      }
      const extracted = extractOwnerRepo(team.githubRepo);
      if (!extracted) {
        return res.status(400).json({ message: 'Team does not have a valid GitHub repository URL linked.' });
      }
      rawOwner = extracted.owner;
      rawRepo = extracted.repo;
      linkedByTeam = true;
    }

    const parsed = githubQuerySchema.safeParse({ owner: rawOwner, repo: rawRepo });
    if (!parsed.success) {
      const firstError = parsed.error.issues?.[0]?.message || 'owner and repo query parameters are required.';
      return res.status(400).json({ message: firstError });
    }

    const { owner, repo } = parsed.data;
    const targetOwner = owner.toLowerCase();
    const targetRepo = repo.toLowerCase();

    let isCallerTeamRepo = linkedByTeam;
    if (!isCallerTeamRepo) {
      const callerTeams = await Team.find({
        members: req.user._id,
        githubRepo: { $exists: true, $ne: '' },
      }).select('githubRepo');

      isCallerTeamRepo = callerTeams.some((t) => {
        const linked = extractOwnerRepo(t.githubRepo);
        return linked && linked.owner === targetOwner && linked.repo === targetRepo;
      });
    }

    const userWithToken = await User.findById(req.user._id).select('+githubAccessToken');
    const userOAuthToken = decryptToken(userWithToken?.githubAccessToken || '');
    const useUserToken = Boolean(userOAuthToken && isCallerTeamRepo);
    const useServerToken = Boolean(!useUserToken && isCallerTeamRepo && process.env.GITHUB_TOKEN);
    const authToken = useUserToken ? userOAuthToken : useServerToken ? process.env.GITHUB_TOKEN : '';

    const cacheKey = `${authToken ? (useUserToken ? `u:${req.user._id}` : 'srv') : 'pub'}:${targetOwner}/${targetRepo}`;
    const cachedEntry = repoCache.get(cacheKey);
    if (cachedEntry && cachedEntry.expiresAt > Date.now()) {
      return res.json({ ...cachedEntry.payload, cached: true });
    }

    const octokit = new Octokit(authToken ? { auth: authToken } : {});

    const [repoRes, commitsRes, branchesRes, pullsRes, contribRes] = await Promise.all([
      octokit.repos.get({ owner, repo }),
      octokit.repos.listCommits({ owner, repo, per_page: 5 }),
      octokit.repos.listBranches ? octokit.repos.listBranches({ owner, repo, per_page: 5 }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      octokit.pulls?.list ? octokit.pulls.list({ owner, repo, state: 'open', per_page: 5 }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
      octokit.repos.listContributors ? octokit.repos.listContributors({ owner, repo, per_page: 5 }).catch(() => ({ data: [] })) : Promise.resolve({ data: [] }),
    ]);

    const repoData = repoRes.data;
    const payload = {
      configuredToken: Boolean(authToken),
      isTeamRepo: isCallerTeamRepo,
      cached: false,
      repository: {
        fullName: repoData.full_name,
        description: repoData.description,
        stars: repoData.stargazers_count,
        forks: repoData.forks_count,
        openIssues: repoData.open_issues_count ?? 0,
        defaultBranch: repoData.default_branch || 'main',
        language: repoData.language,
        url: repoData.html_url,
        updatedAt: repoData.updated_at,
      },
      branches: (branchesRes.data || []).map((b) => ({ name: b.name, protected: Boolean(b.protected) })),
      recentCommits: (commitsRes.data || []).map((c) => ({
        sha: c.sha.slice(0, 7),
        message: c.commit.message,
        author: c.commit.author?.name,
        date: c.commit.author?.date,
      })),
      pullRequests: (pullsRes.data || []).map((pr) => ({
        number: pr.number,
        title: pr.title,
        state: pr.state,
        author: pr.user?.login,
        url: pr.html_url,
      })),
      contributors: (contribRes.data || []).map((u) => ({
        login: u.login,
        contributions: u.contributions,
        url: u.html_url,
      })),
    };

    repoCache.set(cacheKey, { expiresAt: Date.now() + CACHE_TTL_MS, payload });
    res.json(payload);
  } catch (err) {
    if (err.status === 404 || err.status === 403 || err.status === 401) {
      return res.status(err.status === 401 ? 403 : err.status).json({
        message: 'GitHub repository not found, rate-limited, or is private without team repository authorization.',
      });
    }
    next(err);
  }
});

router.clearRepoCache = () => repoCache.clear();

module.exports = router;
