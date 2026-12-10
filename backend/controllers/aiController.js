const { z } = require('zod');
const AiLog = require('../models/AiLog');
const Event = require('../models/Event');
const Team = require('../models/Team');
const Task = require('../models/Task');
const { callGemini, sanitizeText, parseJsonSafely } = require('../services/aiService');

const {
  aiChatSchema,
  aiIdeasSchema,
  aiPlanTasksSchema,
  aiMatchSchema,
  aiReviewSchema,
  aiAnalyzerSchema,
  aiDocumentSchema,
  aiCodeReviewSchema,
  firstZodMessage,
} = require('../utils/validation');

function getDailyQuotaLimit() {
  const n = Number(process.env.AI_DAILY_QUOTA || 50);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 50;
}

function getGlobalDailyQuotaLimit() {
  const n = Number(process.env.AI_GLOBAL_DAILY_QUOTA || 500);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 500;
}

async function getUserUsageToday(userId) {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return AiLog.countDocuments({ user: userId, createdAt: { $gte: since } });
}

async function getGlobalUsageToday() {
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  return AiLog.countDocuments({ createdAt: { $gte: since } });
}

const aiPlannedTaskSchema = z.object({
  title: z.string().trim().min(1).max(140),
  description: z.string().trim().max(1500).optional().default(''),
  priority: z.enum(['low', 'medium', 'high']).optional().default('medium'),
});
const aiPlannedTasksOutputSchema = z.array(aiPlannedTaskSchema).min(1).max(8);

async function enforceDailyQuota(userId, res) {
  const [limit, globalLimit, used, globalUsed] = await Promise.all([
    Promise.resolve(getDailyQuotaLimit()),
    Promise.resolve(getGlobalDailyQuotaLimit()),
    getUserUsageToday(userId),
    getGlobalUsageToday(),
  ]);

  if (globalUsed >= Math.floor(globalLimit * 0.8) && globalUsed < globalLimit) {
    console.warn(`[AI_QUOTA_ALERT] Global AI usage reached ${globalUsed}/${globalLimit} (80%+ threshold).`);
  }

  if (globalUsed >= globalLimit) {
    res.status(429).json({
      message: 'Platform daily AI capacity reached. Please try again later.',
      globalUsedToday: globalUsed,
      globalDailyLimit: globalLimit,
    });
    return false;
  }

  if (used >= limit) {
    res.status(429).json({
      message: `Daily AI quota reached (${used}/${limit} requests in the last 24 hours).`,
      usedToday: used,
      dailyLimit: limit,
    });
    return false;
  }
  return true;
}

async function logAi(userId, feature, promptLength, success, result = {}) {
  try {
    await AiLog.create({
      user: userId,
      feature,
      promptLength,
      success,
      model: typeof result === 'string' ? result : result.model || 'unknown',
      live: Boolean(result?.live),
      latencyMs: Number(result?.latencyMs || 0),
      tokensEstimate: Number(result?.tokensEstimate || 0),
    });
  } catch {
    // Non-blocking audit log
  }
}

exports.getUsage = async (req, res, next) => {
  try {
    const dailyLimit = getDailyQuotaLimit();
    const usedToday = await getUserUsageToday(req.user._id);
    res.json({
      usedToday,
      dailyLimit,
      remaining: Math.max(0, dailyLimit - usedToday),
      configured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      model: process.env.GEMINI_MODEL || 'gemini-flash-latest',
    });
  } catch (err) {
    next(err);
  }
};

function metaFields(result) {
  return {
    model: result.model,
    live: Boolean(result.live),
    fallback: Boolean(result.fallback),
    ...(result.warning ? { warning: result.warning } : {}),
  };
}

exports.chat = async (req, res, next) => {
  try {
    const parsed = aiChatSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Message is required.') });
    }
    if (!(await enforceDailyQuota(req.user._id, res))) return;
    const message = sanitizeText(parsed.data.message);

    const events = await Event.find().select('title theme submissionDeadline rules').limit(5);
    const result = await callGemini({
      systemInstruction:
        'You are HackSync AI Copilot, a concise, practical hackathon mentor. Answer questions about hackathon rules, deadlines, architecture, and platform usage using the provided event context.',
      userData: { question: message, activeEvents: events, userRole: req.user.role },
      fallbackFn: () =>
        `Here is your HackSync Copilot guidance for "${message.slice(0, 60)}":\n\n` +
        `1. Check active deadlines in the Events tab (${events[0]?.title || 'Smart Campus Hack'}).\n` +
        `2. Break your MVP into 3 core user flows: Auth, Primary Feature, and Demo View.\n` +
        `3. Use the AI Task Planner on your team board to turn your idea into trackable Kanban tasks.`,
    });

    await logAi(req.user._id, 'chat', message.length, !result.errorDetail, result);
    res.json({ reply: result.text, ...metaFields(result) });
  } catch (err) {
    await logAi(req.user._id, 'chat', 0, false, 'error');
    next(err);
  }
};

exports.ideas = async (req, res, next) => {
  try {
    const parsed = aiIdeasSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error) });
    }
    if (!(await enforceDailyQuota(req.user._id, res))) return;
    const theme = sanitizeText(parsed.data.theme || 'Campus & Student Productivity');
    const skills = sanitizeText(parsed.data.skills || (req.user.skills || []).join(', ') || 'React, Node.js, MongoDB');
    const timeLimit = sanitizeText(parsed.data.timeLimit || '24 hours');

    const result = await callGemini({
      systemInstruction:
        'Return JSON array of 3 hackathon project ideas. Each object must have: title (string), summary (string), features (array of 3 strings), stack (array of strings).',
      userData: { theme, skills, timeLimit },
      expectJson: true,
      fallbackFn: () =>
        JSON.stringify([
          {
            title: 'CampusPulse AI',
            summary: `Smart ${theme} assistant tailored for ${timeLimit} delivery using ${skills}.`,
            features: ['Live queue & room occupancy tracker', 'AI schedule optimizer', 'One-click team alerts'],
            stack: ['React', 'Node.js', 'Express', 'MongoDB', 'Gemini AI'],
          },
          {
            title: 'StudySync Mesh',
            summary: 'Peer-to-peer micro-study matcher with shared Kanban sprint goals.',
            features: ['Skill-based partner matching', 'Shared Pomodoro sprint board', 'AI flashcard recap'],
            stack: ['React', 'Tailwind CSS', 'Socket.io', 'MongoDB'],
          },
          {
            title: 'EcoRoute Campus',
            summary: 'Real-time sustainable transit and carpool coordinator for college events.',
            features: ['Live route pooling', 'Carbon savings leaderboard', 'QR check-in verification'],
            stack: ['Vite', 'Express', 'MongoDB', 'Leaflet'],
          },
        ]),
    });

    const ideas = parseJsonSafely(result.text, [
      { title: 'AI Idea', summary: result.text, features: [], stack: [] },
    ]);

    await logAi(req.user._id, 'ideas', theme.length + skills.length, !result.errorDetail, result.model);
    res.json({ ideas: Array.isArray(ideas) ? ideas : [ideas], ...metaFields(result) });
  } catch (err) {
    await logAi(req.user._id, 'ideas', 0, false, 'error');
    next(err);
  }
};

exports.planTasks = async (req, res, next) => {
  try {
    const parsedBody = aiPlanTasksSchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({ message: firstZodMessage(parsedBody.error, 'Project description is required.') });
    }
    if (!(await enforceDailyQuota(req.user._id, res))) return;
    const { teamId, projectDescription, deadline } = parsedBody.data;
    const desc = sanitizeText(projectDescription);

    let team = null;
    if (teamId) {
      team = await Team.findById(teamId);
      if (!team) return res.status(404).json({ message: 'Team not found.' });
      const isMember = team.members.some((m) => String(m) === String(req.user._id));
      if (!isMember && req.user.role !== 'organizer') {
        return res.status(403).json({ message: 'Only team members can plan tasks for this team.' });
      }
    }

    const result = await callGemini({
      systemInstruction:
        'Return a JSON array of 5 actionable Kanban tasks for this hackathon project. Each item must have: title (string), description (string), priority ("low"|"medium"|"high").',
      userData: { projectDescription: desc, deadline: sanitizeText(deadline || '48 hours') },
      expectJson: true,
      fallbackFn: () =>
        JSON.stringify([
          { title: 'Design core API & MongoDB schemas', description: `Define data models for: ${desc.slice(0, 80)}`, priority: 'high' },
          { title: 'Build JWT auth & role-protected routes', description: 'Set up login, register, and middleware guards.', priority: 'high' },
          { title: 'Implement primary UI screens', description: 'Build responsive React views and connect Axios client.', priority: 'medium' },
          { title: 'Integrate Gemini AI endpoint', description: 'Wire backend AI service with rate limiting.', priority: 'medium' },
          { title: 'Prepare demo script & submission screenshots', description: 'Verify end-to-end flow and upload project.', priority: 'low' },
        ]),
    });

    const parsed = parseJsonSafely(result.text, [
      { title: 'Review AI Plan', description: String(result.text || '').slice(0, 1500), priority: 'medium' },
    ]);
    const rawArray = Array.isArray(parsed) ? parsed.slice(0, 8) : [parsed];
    const validatedPlan = aiPlannedTasksOutputSchema.safeParse(rawArray);
    const planned = validatedPlan.success
      ? validatedPlan.data
      : [
          {
            title: 'Review AI Plan',
            description: String(result.text || '').slice(0, 1500),
            priority: 'medium',
          },
        ];

    const savedTasks = [];
    if (team) {
      for (const item of planned) {
        const created = await Task.create({
          title: item.title,
          description: item.description,
          priority: item.priority,
          status: 'todo',
          team: team._id,
          createdBy: req.user._id,
        });
        savedTasks.push(created);
      }
    }

    await logAi(req.user._id, 'plan-tasks', desc.length, !result.errorDetail, result.model);
    res.json({
      tasks: savedTasks.length ? savedTasks : planned,
      savedToBoard: Boolean(team),
      ...metaFields(result),
    });
  } catch (err) {
    await logAi(req.user._id, 'plan-tasks', 0, false, 'error');
    next(err);
  }
};

exports.match = async (req, res, next) => {
  try {
    const parsedBody = aiMatchSchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({ message: firstZodMessage(parsedBody.error) });
    }
    if (!(await enforceDailyQuota(req.user._id, res))) return;
    const skills = parsedBody.data.skills?.length
      ? parsedBody.data.skills
      : req.user.skills?.length
      ? req.user.skills
      : ['React', 'Node.js'];

    const teams = await Team.find().select('name description lookingForSkills members').limit(15);

    const result = await callGemini({
      systemInstruction:
        'Return a JSON array of up to 3 best team matches for the user. Each object: teamId, teamName, fitScore (0-100), reason (1 concise sentence).',
      userData: { userSkills: skills, teams },
      expectJson: true,
      fallbackFn: () =>
        JSON.stringify(
          teams.slice(0, 3).map((t, idx) => ({
            teamId: t._id,
            teamName: t.name,
            fitScore: Math.max(72, 95 - idx * 8),
            reason: `Your skills (${skills.slice(0, 2).join(', ')}) complement ${t.name}'s open needs (${(t.lookingForSkills || []).join(', ') || 'full-stack'}).`,
          }))
        ),
    });

    const parsed = parseJsonSafely(result.text, []);
    const matches = Array.isArray(parsed) ? parsed : [];

    await logAi(req.user._id, 'match', skills.join(',').length, !result.errorDetail, result.model);
    res.json({ matches, ...metaFields(result) });
  } catch (err) {
    await logAi(req.user._id, 'match', 0, false, 'error');
    next(err);
  }
};

exports.review = async (req, res, next) => {
  try {
    const parsedBody = aiReviewSchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({ message: firstZodMessage(parsedBody.error, 'Submission description is required.') });
    }
    if (!(await enforceDailyQuota(req.user._id, res))) return;
    const title = sanitizeText(parsedBody.data.title || '');
    const description = sanitizeText(parsedBody.data.description || '');
    const githubUrl = sanitizeText(parsedBody.data.githubUrl || '');

    const result = await callGemini({
      systemInstruction:
        'Review this hackathon submission draft. Return JSON with: summary (string), strengths (array), missingParts (array), suggestedScore (0-100).',
      userData: { title, description, githubUrl },
      expectJson: true,
      fallbackFn: () =>
        JSON.stringify({
          summary: `"${title || 'Project'}" presents a clear problem statement and technical direction.`,
          strengths: ['Clear core feature scope', 'Defined tech stack'],
          missingParts: [
            githubUrl ? 'Add setup instructions in README' : 'Include a public GitHub repository URL',
            'Add a 2-minute demo video or live URL',
          ],
          suggestedScore: 84,
        }),
    });

    const review = parseJsonSafely(result.text, {
      summary: result.text,
      strengths: [],
      missingParts: [],
      suggestedScore: 80,
    });

    await logAi(req.user._id, 'review', description.length, !result.errorDetail, result.model);
    res.json({ review, ...metaFields(result) });
  } catch (err) {
    await logAi(req.user._id, 'review', 0, false, 'error');
    next(err);
  }
};

exports.analyzeIdea = async (req, res, next) => {
  try {
    const parsedBody = aiAnalyzerSchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({ message: firstZodMessage(parsedBody.error, 'Idea description is required.') });
    }
    if (!(await enforceDailyQuota(req.user._id, res))) return;
    const idea = sanitizeText(parsedBody.data.idea || '');
    const hours = sanitizeText(parsedBody.data.hours || '36');

    const result = await callGemini({
      systemInstruction:
        'Analyze hackathon idea feasibility. Return JSON: feasibilityScore (0-100), complexity ("Low"|"Medium"|"High"), risks (array), recommendations (array).',
      userData: { idea, hours },
      expectJson: true,
      fallbackFn: () =>
        JSON.stringify({
          feasibilityScore: 86,
          complexity: 'Medium',
          risks: ['Scope creep if real-time sync and AI are built simultaneously', 'API rate limits during live demo'],
          recommendations: ['Build the core CRUD flow first', 'Add deterministic fallback for AI demo reliability'],
        }),
    });

    const analysis = parseJsonSafely(result.text, {
      feasibilityScore: 80,
      complexity: 'Medium',
      risks: [],
      recommendations: [result.text],
    });

    await logAi(req.user._id, 'analyzer', idea.length, !result.errorDetail, result.model);
    res.json({ analysis, ...metaFields(result) });
  } catch (err) {
    await logAi(req.user._id, 'analyzer', 0, false, 'error');
    next(err);
  }
};

exports.generateDocument = async (req, res, next) => {
  try {
    const parsedBody = aiDocumentSchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({ message: firstZodMessage(parsedBody.error, 'Project description is required.') });
    }
    if (!(await enforceDailyQuota(req.user._id, res))) return;
    const title = sanitizeText(parsedBody.data.title || 'HackSync Project');
    const description = sanitizeText(parsedBody.data.description || '');
    const docType = sanitizeText(parsedBody.data.docType || 'readme');

    const result = await callGemini({
      systemInstruction: `Generate a crisp, well-structured ${docType === 'pitch' ? '5-slide hackathon pitch script' : 'GitHub README.md'} in Markdown.`,
      userData: { title, description, docType },
      fallbackFn: () =>
        docType === 'pitch'
          ? `# ${title} — 3-Minute Pitch\n\n1. **Problem:** ${description.slice(0, 120)}\n2. **Solution:** Unified MERN + AI workflow.\n3. **Live Demo:** Auth -> Team Board -> AI Planner -> Submission.\n4. **Architecture:** React, Express, MongoDB, Gemini AI.\n5. **Impact:** Built for rapid student execution.`
          : `# ${title}\n\n${description}\n\n## Tech Stack\n- React + Vite + Tailwind CSS\n- Node.js + Express + MongoDB\n- Google Gemini AI\n\n## Quick Start\n\`\`\`bash\nnpm install && npm run dev\n\`\`\``,
    });

    await logAi(req.user._id, 'document', description.length, !result.errorDetail, result);
    res.json({ content: result.text, ...metaFields(result) });
  } catch (err) {
    await logAi(req.user._id, 'document', 0, false, 'error');
    next(err);
  }
};

exports.codeReview = async (req, res, next) => {
  try {
    const parsedBody = aiCodeReviewSchema.safeParse(req.body);
    if (!parsedBody.success) {
      return res.status(400).json({ message: firstZodMessage(parsedBody.error, 'Code snippet is required.') });
    }
    if (!(await enforceDailyQuota(req.user._id, res))) return;

    const code = sanitizeText(parsedBody.data.code);
    const language = sanitizeText(parsedBody.data.language || 'JavaScript');
    const context = sanitizeText(parsedBody.data.context || '');

    const result = await callGemini({
      systemInstruction:
        'Review this hackathon code snippet for quality and security. Return JSON with: rating (0-100), summary (string), securityIssues (array of strings), improvements (array of strings).',
      userData: { language, context, code },
      expectJson: true,
      fallbackFn: () =>
        JSON.stringify({
          rating: 82,
          summary: `Code review fallback for ${language} snippet (${code.length} chars). Set GEMINI_API_KEY for live review.`,
          securityIssues: ['Validate and sanitize all untrusted inputs at API boundaries.'],
          improvements: ['Extract repeated logic into small single-purpose helpers.', 'Add automated unit tests for edge cases.'],
        }),
    });

    const review = parseJsonSafely(result.text, {
      rating: 80,
      summary: result.text,
      securityIssues: [],
      improvements: [],
    });

    await logAi(req.user._id, 'code-review', code.length, !result.errorDetail, result);
    res.json({ review, ...metaFields(result) });
  } catch (err) {
    await logAi(req.user._id, 'code-review', 0, false, 'error');
    next(err);
  }
};
