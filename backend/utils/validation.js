const { z } = require('zod');

const OBJECT_ID_REGEX = /^[0-9a-fA-F]{24}$/;

function isValidObjectId(value) {
  return typeof value === 'string' && OBJECT_ID_REGEX.test(value);
}

function escapeRegex(value) {
  return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const objectIdSchema = z.string().trim().regex(OBJECT_ID_REGEX, 'Invalid ID format.');

const httpUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => {
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must start with http:// or https://');

const optionalHttpUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((val) => {
    if (!val) return true;
    try {
      const u = new URL(val);
      return u.protocol === 'http:' || u.protocol === 'https:';
    } catch {
      return false;
    }
  }, 'URL must start with http:// or https://');

function parsePagination(query = {}, defaultLimit = 50, maxLimit = 100) {
  const rawPage = Number(query.page || 1);
  const rawLimit = Number(query.limit || defaultLimit);
  const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= maxLimit ? rawLimit : defaultLimit;
  const search = typeof query.search === 'string' ? query.search.trim().slice(0, 100) : '';
  return { page, limit, skip: (page - 1) * limit, search };
}

function firstZodMessage(error, fallback = 'Invalid request data.') {
  return error?.issues?.[0]?.message || fallback;
}

const registerSchema = z.object({
  name: z.string({ required_error: 'Name is required.' }).trim().min(1, 'Name is required.').max(80),
  email: z.string({ required_error: 'Email is required.' }).trim().email('Valid email is required.').max(120),
  password: z
    .string({ required_error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(128),
  skills: z.union([z.array(z.string().trim().max(50)).max(30), z.string().max(500)]).optional(),
});

const loginSchema = z.object({
  email: z.string({ required_error: 'Email is required.' }).trim().email('Valid email is required.'),
  password: z.string({ required_error: 'Password is required.' }).min(1, 'Password is required.').max(128),
});

const forgotPasswordSchema = z.object({
  email: z.string({ required_error: 'Valid email is required.' }).trim().email('Valid email is required.').max(120),
});

const resetPasswordSchema = z.object({
  password: z
    .string({ required_error: 'Password is required.' })
    .min(8, 'Password must be at least 8 characters.')
    .max(128),
});

const changePasswordSchema = z.object({
  currentPassword: z.string({ required_error: 'Current password is required.' }).min(1, 'Current password is required.').max(128),
  newPassword: z
    .string({ required_error: 'New password is required.' })
    .min(8, 'New password must be at least 8 characters.')
    .max(128),
});

const updatePreferencesSchema = z.object({
  emailEnabled: z.boolean().optional(),
  deadlineReminders: z.boolean().optional(),
});

const updateUserSchema = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  bio: z.string().trim().max(500).optional(),
  location: z.string().trim().max(100).optional(),
  availability: z.string().trim().max(60).optional(),
  skills: z.union([z.array(z.string().trim().max(50)).max(30), z.string().max(500)]).optional(),
  role: z.enum(['participant', 'leader', 'organizer', 'judge']).optional(),
});

const createTeamSchema = z.object({
  name: z.string({ required_error: 'Team name is required.' }).trim().min(1, 'Team name is required.').max(80),
  description: z.string().trim().max(1000).optional(),
  event: z.union([objectIdSchema, z.literal('')]).optional(),
  lookingForSkills: z.union([z.array(z.string().trim().max(50)).max(20), z.string().max(500)]).optional(),
});

const updateTeamSchema = z.object({
  name: z.string().trim().min(1, 'Team name is required.').max(80).optional(),
  description: z.string().trim().max(1000).optional(),
  lookingForSkills: z.union([z.array(z.string().trim().max(50)).max(20), z.string().max(500)]).optional(),
});

const transferLeadershipSchema = z.object({
  newLeaderId: objectIdSchema,
});

const joinRequestSchema = z.object({
  message: z.string().trim().max(300).optional(),
});

const handleJoinRequestSchema = z.object({
  action: z.enum(['accepted', 'rejected'], {
    errorMap: () => ({ message: 'Action must be accepted or rejected.' }),
  }),
});

const updateWorkspaceSchema = z.object({
  githubRepo: optionalHttpUrlSchema.optional(),
  demoScript: z.string().max(5000).optional(),
  designFolder: optionalHttpUrlSchema.optional(),
  docsContent: z.string().max(20000).optional(),
  roadmap: z
    .array(
      z.object({
        title: z.string().trim().min(1).max(140),
        status: z.enum(['planned', 'in-progress', 'done']).optional(),
        targetDate: z.string().trim().max(40).optional(),
      })
    )
    .max(30)
    .optional(),
});

const subtaskSchema = z.object({
  title: z.string().trim().min(1).max(140),
  done: z.boolean().optional(),
});

const createTaskSchema = z.object({
  title: z.string({ required_error: 'Task title is required.' }).trim().min(1, 'Task title is required.').max(140),
  description: z.string().trim().max(1500).optional(),
  status: z.enum(['todo', 'in-progress', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  dueDate: z.string().datetime({ offset: true }).or(z.string().min(1)).optional().nullable(),
  team: objectIdSchema,
  assignedTo: objectIdSchema.optional().nullable(),
  subtasks: z.array(subtaskSchema).max(20).optional(),
});

const updateTaskSchema = z.object({
  title: z.string().trim().min(1).max(140).optional(),
  description: z.string().trim().max(1500).optional(),
  status: z.enum(['todo', 'in-progress', 'done']).optional(),
  priority: z.enum(['low', 'medium', 'high']).optional(),
  dueDate: z.union([z.string().min(1), z.null()]).optional(),
  assignedTo: z.union([objectIdSchema, z.null(), z.literal('')]).optional(),
  subtasks: z.array(subtaskSchema).max(20).optional(),
});

const createEventSchema = z.object({
  title: z.string({ required_error: 'Title is required.' }).trim().min(1, 'Title is required.').max(120),
  description: z.string({ required_error: 'Description is required.' }).trim().min(1, 'Description is required.').max(3000),
  theme: z.string().trim().max(120).optional(),
  rules: z.union([z.array(z.string().trim().max(300)).max(30), z.string().max(3000)]).optional(),
  startDate: z.coerce.date({ required_error: 'Valid startDate is required.' }),
  submissionDeadline: z.coerce.date({ required_error: 'Valid submissionDeadline is required.' }),
  maxTeamSize: z.coerce.number().int().min(1).max(10).optional(),
  prizePool: z.string().trim().max(200).optional(),
});

const updateEventSchema = createEventSchema.partial();

const createSubmissionSchema = z.object({
  team: objectIdSchema,
  event: objectIdSchema,
  title: z.string({ required_error: 'Title is required.' }).trim().min(1, 'Title is required.').max(140),
  description: z.string({ required_error: 'Description is required.' }).trim().min(1, 'Description is required.').max(4000),
  techStack: z.union([z.array(z.string().trim().max(60)).max(25), z.string().max(500)]).optional(),
  githubUrl: httpUrlSchema,
  demoUrl: optionalHttpUrlSchema.optional(),
});

const criterionScore = z
  .number({ invalid_type_error: 'Criteria scores must be valid numbers between 0 and 25.' })
  .finite('Criteria scores must be finite numbers.')
  .min(0, 'Criteria scores must be between 0 and 25.')
  .max(25, 'Criteria scores must be between 0 and 25.');

const scoreSubmissionSchema = z
  .object({
    score: z
      .number({ invalid_type_error: 'Score must be a number between 0 and 100.' })
      .finite('Score must be a finite number.')
      .min(0, 'Score must be between 0 and 100.')
      .max(100, 'Score must be between 0 and 100.')
      .optional(),
    criteriaScores: z
      .object({
        innovation: criterionScore,
        technical: criterionScore,
        design: criterionScore,
        impact: criterionScore,
      })
      .strict()
      .optional(),
    feedback: z.string().trim().max(2000).optional(),
  })
  .refine((data) => data.criteriaScores !== undefined || data.score !== undefined, {
    message: 'Provide either criteriaScores or score.',
  });

const chatMessageSchema = z.object({
  text: z.string({ required_error: 'Message text is required.' }).trim().min(1, 'Message text is required.').max(2000),
  channel: z.enum(['general', 'backend', 'frontend', 'design']).optional(),
  taskRef: objectIdSchema.optional().nullable(),
});

const createMeetingSchema = z.object({
  team: objectIdSchema,
  title: z.string({ required_error: 'Meeting title is required.' }).trim().min(1, 'Meeting title is required.').max(120),
  scheduledFor: z.coerce.date().optional(),
  slidesUrl: optionalHttpUrlSchema.optional(),
});

const updateMeetingSchema = z.object({
  notes: z.string().max(5000).optional(),
  actionItems: z.array(z.string().trim().max(300)).max(50).optional(),
  status: z.enum(['scheduled', 'live', 'ended']).optional(),
  slidesUrl: optionalHttpUrlSchema.optional(),
});

const AI_MAX_PROMPT = 2000;

const aiChatSchema = z.object({
  message: z
    .string({ required_error: 'Message is required.' })
    .trim()
    .min(1, 'Message is required.')
    .max(AI_MAX_PROMPT, `Prompt must not exceed ${AI_MAX_PROMPT} characters.`),
});

const aiIdeasSchema = z.object({
  theme: z.string().trim().max(300).optional(),
  skills: z.string().trim().max(400).optional(),
  timeLimit: z.string().trim().max(60).optional(),
});

const aiPlanTasksSchema = z.object({
  teamId: objectIdSchema.optional().nullable(),
  projectDescription: z
    .string({ required_error: 'Project description is required.' })
    .trim()
    .min(1, 'Project description is required.')
    .max(AI_MAX_PROMPT, `Project description must not exceed ${AI_MAX_PROMPT} characters.`),
  deadline: z.string().trim().max(80).optional(),
});

const aiMatchSchema = z.object({
  skills: z.array(z.string().trim().max(50)).max(25).optional(),
});

const aiReviewSchema = z.object({
  title: z.string().trim().max(140).optional(),
  description: z
    .string({ required_error: 'Submission description is required.' })
    .trim()
    .min(1, 'Submission description is required.')
    .max(AI_MAX_PROMPT, `Submission description must not exceed ${AI_MAX_PROMPT} characters.`),
  githubUrl: optionalHttpUrlSchema.optional(),
});

const aiAnalyzerSchema = z.object({
  idea: z
    .string({ required_error: 'Idea description is required.' })
    .trim()
    .min(1, 'Idea description is required.')
    .max(AI_MAX_PROMPT, `Idea description must not exceed ${AI_MAX_PROMPT} characters.`),
  hours: z.union([z.string().trim().max(20), z.number().min(1).max(1000)]).optional(),
});

const aiDocumentSchema = z.object({
  title: z.string().trim().max(140).optional(),
  description: z
    .string({ required_error: 'Project description is required.' })
    .trim()
    .min(1, 'Project description is required.')
    .max(AI_MAX_PROMPT, `Project description must not exceed ${AI_MAX_PROMPT} characters.`),
  docType: z.enum(['readme', 'pitch']).optional(),
});

const aiCodeReviewSchema = z.object({
  language: z.string().trim().max(40).optional(),
  code: z
    .string({ required_error: 'Code snippet is required.' })
    .trim()
    .min(1, 'Code snippet is required.')
    .max(AI_MAX_PROMPT, `Code snippet must not exceed ${AI_MAX_PROMPT} characters.`),
  context: z.string().trim().max(400).optional(),
});

function getPrimaryClientUrl(raw = process.env.CLIENT_URL) {
  const first = String(raw || 'http://localhost:5173')
    .split(',')
    .map((u) => u.trim())
    .find(Boolean);
  return (first || 'http://localhost:5173').replace(/\/$/, '');
}

module.exports = {
  isValidObjectId,
  escapeRegex,
  parsePagination,
  firstZodMessage,
  getPrimaryClientUrl,
  objectIdSchema,
  registerSchema,
  loginSchema,
  forgotPasswordSchema,
  resetPasswordSchema,
  changePasswordSchema,
  updatePreferencesSchema,
  updateUserSchema,
  createTeamSchema,
  updateTeamSchema,
  transferLeadershipSchema,
  joinRequestSchema,
  handleJoinRequestSchema,
  updateWorkspaceSchema,
  createTaskSchema,
  updateTaskSchema,
  createEventSchema,
  updateEventSchema,
  createSubmissionSchema,
  scoreSubmissionSchema,
  chatMessageSchema,
  createMeetingSchema,
  updateMeetingSchema,
  aiChatSchema,
  aiIdeasSchema,
  aiPlanTasksSchema,
  aiMatchSchema,
  aiReviewSchema,
  aiAnalyzerSchema,
  aiDocumentSchema,
  aiCodeReviewSchema,
};
