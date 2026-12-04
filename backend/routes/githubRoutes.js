const router = require('express').Router();
const { Octokit } = require('@octokit/rest');
const { protect } = require('../middleware/auth');

router.get('/repos', protect, async (req, res, next) => {
  try {
    const { owner, repo } = req.query;
    if (!owner || !repo) {
      return res.status(400).json({ message: 'owner and repo query parameters are required.' });
    }

    const octokit = new Octokit(
      process.env.GITHUB_TOKEN ? { auth: process.env.GITHUB_TOKEN } : {}
    );

    const [{ data: repoData }, { data: commits }] = await Promise.all([
      octokit.repos.get({ owner: String(owner), repo: String(repo) }),
      octokit.repos.listCommits({ owner: String(owner), repo: String(repo), per_page: 5 }),
    ]);

    res.json({
      configuredToken: Boolean(process.env.GITHUB_TOKEN),
      repository: {
        fullName: repoData.full_name,
        description: repoData.description,
        stars: repoData.stargazers_count,
        forks: repoData.forks_count,
        language: repoData.language,
        url: repoData.html_url,
      },
      recentCommits: commits.map((c) => ({
        sha: c.sha.slice(0, 7),
        message: c.commit.message,
        author: c.commit.author?.name,
        date: c.commit.author?.date,
      })),
    });
  } catch (err) {
    if (err.status === 404) {
      return res.status(404).json({ message: 'GitHub repository not found or is private without a valid GITHUB_TOKEN.' });
    }
    next(err);
  }
});

module.exports = router;
