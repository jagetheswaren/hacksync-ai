const Submission = require('../models/Submission');
const Team = require('../models/Team');
const Event = require('../models/Event');
const User = require('../models/User');
const { uploadImageBuffer } = require('../config/cloudinary');
const { IMAGE_TYPES, validateFileEntry } = require('../utils/fileValidation');
const { notifyMany } = require('../services/notificationService');
const { sendSubmissionConfirmationEmail, sendScorePublishedEmail } = require('../services/emailService');
const {
  isValidObjectId,
  escapeRegex,
  parsePagination,
  createSubmissionSchema,
  scoreSubmissionSchema,
  firstZodMessage,
} = require('../utils/validation');

exports.createSubmission = async (req, res, next) => {
  try {
    const parsed = createSubmissionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: firstZodMessage(parsed.error, 'Team, event, title, description, and GitHub URL are required.'),
      });
    }

    const { team: teamId, event: eventId, title, description, techStack, githubUrl, demoUrl } = parsed.data;

    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ message: 'Team not found.' });
    if (String(team.leader) !== String(req.user._id) && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only the team leader can submit the project.' });
    }

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found.' });

    // A team may only submit to the event it is registered for.
    if (team.event && String(team.event) !== String(event._id)) {
      return res.status(400).json({ message: 'This team is not registered for the selected event.' });
    }

    // Server-side deadline check
    if (new Date() > new Date(event.submissionDeadline)) {
      return res.status(400).json({ message: 'Submission deadline has passed for this event.' });
    }

    const images = [];
    if (Array.isArray(req.files) && req.files.length > 0) {
      for (const file of req.files) {
        const check = validateFileEntry(file, IMAGE_TYPES);
        if (!check.valid) {
          return res.status(400).json({ message: check.message || 'Invalid screenshot image file.' });
        }
        const uploaded = await uploadImageBuffer(file.buffer, file.mimetype, 'hacksync/submissions');
        images.push(uploaded.url);
      }
    }

    const stackArr = Array.isArray(techStack)
      ? techStack
      : typeof techStack === 'string'
      ? techStack.split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    const submission = await Submission.create({
      team: teamId,
      event: eventId,
      title: title.trim(),
      description: description.trim(),
      techStack: stackArr,
      githubUrl: githubUrl.trim(),
      demoUrl: demoUrl?.trim() || '',
      images,
    });

    const populated = await Submission.findById(submission._id)
      .populate('team', 'name')
      .populate('event', 'title');

    await notifyMany({
      io: req.app.get('io'),
      userIds: team.members,
      actorId: req.user._id,
      type: 'submission_created',
      title: 'Project submitted',
      message: `${team.name} submitted "${submission.title}" to ${event.title}.`,
      link: '/showcase',
      resourceType: 'submission',
      resourceId: submission._id,
    });

    const teamUsers = await User.find({ _id: { $in: team.members } }).select('name email notificationPreferences');
    sendSubmissionConfirmationEmail({
      members: teamUsers,
      team,
      event,
      submission,
      clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
    }).catch(() => {});

    res.status(201).json({ submission: populated });
  } catch (err) {
    next(err);
  }
};

/**
 * Judges' scores and feedback stay private until an organizer publishes the
 * event results. Until then they are visible only to the scoring staff
 * (assigned judges / organizers) and to the submitting team itself.
 */
function canSeeScores(event, submission, user) {
  if (!user) return false;
  if (user.role === 'organizer') return true;
  if (user.role === 'judge') {
    const judges = event?.judges || [];
    return judges.some((j) => String(j) === String(user._id));
  }
  const teamMembers = submission?.team?.members || [];
  return teamMembers.some((m) => String(m._id || m) === String(user._id));
}

function redactScores(submission, event, user) {
  const obj = typeof submission.toObject === 'function' ? submission.toObject() : { ...submission };
  if (event?.resultsPublished) return obj;
  if (canSeeScores(event, obj, user)) return obj;
  delete obj.score;
  delete obj.criteriaScores;
  delete obj.judgeScores;
  delete obj.feedback;
  delete obj.scoredBy;
  return obj;
}

exports.getSubmissions = async (req, res, next) => {
  try {
    const { page, limit, skip, search } = parsePagination(req.query);
    const filter = {};
    if (req.query.event) {
      if (!isValidObjectId(req.query.event)) {
        return res.status(400).json({ message: 'Invalid event ID format.' });
      }
      filter.event = req.query.event;
    }
    if (req.query.team) {
      if (!isValidObjectId(req.query.team)) {
        return res.status(400).json({ message: 'Invalid team ID format.' });
      }
      filter.team = req.query.team;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: rx }, { description: rx }];
    }

    const [submissions, total] = await Promise.all([
      Submission.find(filter)
        .populate('team', 'name members leader')
        .populate('event', 'title theme submissionDeadline judges resultsPublished status')
        .populate('scoredBy', 'name role')
        .populate('judgeScores.judge', 'name role')
        .sort('-score -submittedAt')
        .skip(skip)
        .limit(limit),
      Submission.countDocuments(filter),
    ]);

    res.json({
      submissions: submissions.map((s) => redactScores(s, s.event, req.user)),
      pagination: { page, limit, total, hasMore: skip + submissions.length < total },
    });
  } catch (err) {
    next(err);
  }
};

exports.getSubmissionById = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid submission ID format.' });
    }
    const submission = await Submission.findById(req.params.id)
      .populate('team', 'name members leader')
      .populate('event', 'title theme submissionDeadline judges resultsPublished status')
      .populate('scoredBy', 'name role')
      .populate('judgeScores.judge', 'name role');
    if (!submission) return res.status(404).json({ message: 'Submission not found.' });
    res.json({ submission: redactScores(submission, submission.event, req.user) });
  } catch (err) {
    next(err);
  }
};

exports.updateSubmission = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid submission ID format.' });
    }
    const submission = await Submission.findById(req.params.id);
    if (!submission) return res.status(404).json({ message: 'Submission not found.' });

    const team = await Team.findById(submission.team);
    if (!team) return res.status(404).json({ message: 'Team not found.' });
    if (String(team.leader) !== String(req.user._id) && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only the team leader can update the project submission.' });
    }

    const event = await Event.findById(submission.event);
    if (event && new Date() > new Date(event.submissionDeadline)) {
      return res.status(400).json({ message: 'Submission deadline has passed for this event.' });
    }
    if (event?.resultsPublished) {
      return res.status(409).json({ message: 'Results have been published for this event. Submissions are now locked.' });
    }

    const parsed = createSubmissionSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error) });
    }

    const { title, description, techStack, githubUrl, demoUrl } = parsed.data;
    if (title !== undefined) submission.title = title;
    if (description !== undefined) submission.description = description;
    if (githubUrl !== undefined) submission.githubUrl = githubUrl;
    if (demoUrl !== undefined) submission.demoUrl = demoUrl;
    if (techStack !== undefined) {
      submission.techStack = Array.isArray(techStack)
        ? techStack
        : String(techStack).split(',').map((s) => s.trim()).filter(Boolean);
    }

    if (Array.isArray(req.files) && req.files.length > 0) {
      const uploadedImages = [];
      for (const file of req.files) {
        const check = validateFileEntry(file, IMAGE_TYPES);
        if (!check.valid) {
          return res.status(400).json({ message: check.message || 'Invalid screenshot image file.' });
        }
        const uploaded = await uploadImageBuffer(file.buffer, file.mimetype, 'hacksync/submissions');
        uploadedImages.push(uploaded.url);
      }
      submission.images = uploadedImages;
    }

    submission.version = (submission.version || 1) + 1;
    submission.submittedAt = new Date();
    await submission.save();

    const populated = await Submission.findById(submission._id)
      .populate('team', 'name')
      .populate('event', 'title');
    res.json({ submission: populated });
  } catch (err) {
    next(err);
  }
};

exports.scoreSubmission = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid submission ID format.' });
    }

    const parsed = scoreSubmissionSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Invalid score payload.') });
    }

    const { score, criteriaScores, feedback } = parsed.data;
    const submission = await Submission.findById(req.params.id);
    if (!submission) return res.status(404).json({ message: 'Submission not found.' });

    const event = await Event.findById(submission.event).select('judges title resultsPublished');
    if (req.user.role === 'judge') {
      const assigned = (event?.judges || []).some((j) => String(j) === String(req.user._id));
      if (!assigned) {
        return res.status(403).json({
          message: 'Access denied. You are not assigned as a judge for this event.',
        });
      }
    }

    // Published results are final and must not be rewritten.
    if (event?.resultsPublished) {
      return res.status(409).json({ message: 'Results have already been published for this event. Scores are final.' });
    }

    if (criteriaScores) {
      const { innovation, technical, design, impact } = criteriaScores;
      const total = innovation + technical + design + impact;
      const entry = {
        judge: req.user._id,
        criteriaScores: { innovation, technical, design, impact },
        total,
        feedback: feedback || '',
        scoredAt: new Date(),
      };

      const existingIdx = (submission.judgeScores || []).findIndex(
        (j) => String(j.judge) === String(req.user._id)
      );
      if (existingIdx >= 0) {
        submission.judgeScores[existingIdx] = entry;
      } else {
        submission.judgeScores.push(entry);
      }

      const count = submission.judgeScores.length;
      const avgTotal = Math.round(
        submission.judgeScores.reduce((acc, item) => acc + Number(item.total || 0), 0) / count
      );
      submission.criteriaScores = {
        innovation: Math.round(submission.judgeScores.reduce((a, i) => a + i.criteriaScores.innovation, 0) / count),
        technical: Math.round(submission.judgeScores.reduce((a, i) => a + i.criteriaScores.technical, 0) / count),
        design: Math.round(submission.judgeScores.reduce((a, i) => a + i.criteriaScores.design, 0) / count),
        impact: Math.round(submission.judgeScores.reduce((a, i) => a + i.criteriaScores.impact, 0) / count),
      };
      submission.score = avgTotal;
    } else if (score !== undefined) {
      submission.score = score;
    }

    if (feedback !== undefined) submission.feedback = feedback;
    submission.scoredBy = req.user._id;
    await submission.save();

    const populated = await Submission.findById(submission._id)
      .populate('team', 'name')
      .populate('event', 'title')
      .populate('scoredBy', 'name role')
      .populate('judgeScores.judge', 'name role');

    const teamDoc = await Team.findById(submission.team).select('leader members');
    if (teamDoc) {
      await notifyMany({
        io: req.app.get('io'),
        userIds: [teamDoc.leader, ...(teamDoc.members || [])],
        actorId: req.user._id,
        type: 'submission_scored',
        title: 'Submission scored',
        message: `"${submission.title}" received a score of ${submission.score}/100.`,
        link: '/showcase',
        resourceType: 'submission',
        resourceId: submission._id,
      });

      const scoreRecipients = await User.find({
        _id: { $in: [teamDoc.leader, ...(teamDoc.members || [])] },
      }).select('name email notificationPreferences');
      sendScorePublishedEmail({
        members: scoreRecipients,
        team: teamDoc,
        submission: populated,
        clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
      }).catch(() => {});
    }

    res.json({ submission: populated });
  } catch (err) {
    next(err);
  }
};
