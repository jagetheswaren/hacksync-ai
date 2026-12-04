const Submission = require('../models/Submission');
const Team = require('../models/Team');
const Event = require('../models/Event');
const { uploadImageBuffer } = require('../config/cloudinary');

exports.createSubmission = async (req, res, next) => {
  try {
    const { team: teamId, event: eventId, title, description, techStack, githubUrl, demoUrl } = req.body;
    if (!teamId || !eventId || !title || !description || !githubUrl) {
      return res.status(400).json({ message: 'Team, event, title, description, and GitHub URL are required.' });
    }

    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ message: 'Team not found.' });
    if (String(team.leader) !== String(req.user._id) && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only the team leader can submit the project.' });
    }

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found.' });

    // Server-side deadline check
    if (new Date() > new Date(event.submissionDeadline)) {
      return res.status(400).json({ message: 'Submission deadline has passed for this event.' });
    }

    const images = [];
    if (Array.isArray(req.files) && req.files.length > 0) {
      for (const file of req.files) {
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
    res.status(201).json({ submission: populated });
  } catch (err) {
    next(err);
  }
};

exports.getSubmissions = async (req, res, next) => {
  try {
    const filter = {};
    if (req.query.event) filter.event = req.query.event;
    if (req.query.team) filter.team = req.query.team;

    const submissions = await Submission.find(filter)
      .populate('team', 'name members leader')
      .populate('event', 'title theme submissionDeadline')
      .populate('scoredBy', 'name role')
      .sort('-score -submittedAt');

    res.json({ submissions });
  } catch (err) {
    next(err);
  }
};

exports.getSubmissionById = async (req, res, next) => {
  try {
    const submission = await Submission.findById(req.params.id)
      .populate('team', 'name members leader')
      .populate('event', 'title theme submissionDeadline')
      .populate('scoredBy', 'name role');
    if (!submission) return res.status(404).json({ message: 'Submission not found.' });
    res.json({ submission });
  } catch (err) {
    next(err);
  }
};

exports.scoreSubmission = async (req, res, next) => {
  try {
    const { score, criteriaScores, feedback } = req.body;
    const submission = await Submission.findById(req.params.id);
    if (!submission) return res.status(404).json({ message: 'Submission not found.' });

    if (criteriaScores) {
      const { innovation = 0, technical = 0, design = 0, impact = 0 } = criteriaScores;
      submission.criteriaScores = { innovation, technical, design, impact };
      submission.score = Number(innovation) + Number(technical) + Number(design) + Number(impact);
    } else if (score !== undefined) {
      submission.score = Number(score);
    }

    if (feedback !== undefined) submission.feedback = String(feedback).trim();
    submission.scoredBy = req.user._id;
    await submission.save();

    const populated = await Submission.findById(submission._id)
      .populate('team', 'name')
      .populate('event', 'title')
      .populate('scoredBy', 'name role');
    res.json({ submission: populated });
  } catch (err) {
    next(err);
  }
};
