const Event = require('../models/Event');
const Team = require('../models/Team');
const User = require('../models/User');
const { createNotification } = require('../services/notificationService');
const { sendEventRegistrationEmail } = require('../services/emailService');
const { processUpcomingDeadlineReminders } = require('../services/reminderService');
const {
  isValidObjectId,
  escapeRegex,
  parsePagination,
  createEventSchema,
  updateEventSchema,
  firstZodMessage,
} = require('../utils/validation');

exports.getEvents = async (req, res, next) => {
  try {
    const { page, limit, skip, search } = parsePagination(req.query);
    const filter = {};
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ title: rx }, { theme: rx }, { description: rx }];
    }

    const [events, total] = await Promise.all([
      Event.find(filter)
        .sort('startDate')
        .populate('createdBy', 'name')
        .populate('judges', 'name skills photo')
        .skip(skip)
        .limit(limit),
      Event.countDocuments(filter),
    ]);

    res.json({
      events,
      pagination: { page, limit, total, hasMore: skip + events.length < total },
    });
  } catch (err) {
    next(err);
  }
};

exports.getEventById = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid event ID format.' });
    }
    const event = await Event.findById(req.params.id)
      .populate('createdBy', 'name')
      .populate('judges', 'name skills photo');
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    const teams = await Team.find({ event: event._id })
      .select('-joinRequests -githubRepo -demoScript -designFolder -docsContent -roadmap -whiteboardStrokes')
      .populate('leader', 'name')
      .populate('members', 'name skills');
    res.json({ event, teams });
  } catch (err) {
    next(err);
  }
};

exports.createEvent = async (req, res, next) => {
  try {
    const parsed = createEventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        message: firstZodMessage(parsed.error, 'Title, description, startDate, and submissionDeadline are required.'),
      });
    }

    const { title, description, theme, rules, startDate, submissionDeadline, maxTeamSize, prizePool } = parsed.data;
    if (submissionDeadline < startDate) {
      return res.status(400).json({ message: 'Submission deadline must be after start date.' });
    }

    const event = await Event.create({
      title,
      description,
      theme: theme || 'Open Innovation',
      rules: Array.isArray(rules)
        ? rules
        : typeof rules === 'string'
        ? rules.split('\n').map((r) => r.trim()).filter(Boolean)
        : [],
      startDate,
      submissionDeadline,
      maxTeamSize: maxTeamSize || 4,
      prizePool: prizePool || 'Certificates & Swag',
      createdBy: req.user._id,
    });
    res.status(201).json({ event });
  } catch (err) {
    next(err);
  }
};

exports.updateEvent = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid event ID format.' });
    }

    const parsed = updateEventSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error) });
    }

    const updates = { ...parsed.data };
    if (typeof updates.rules === 'string') {
      updates.rules = updates.rules.split('\n').map((r) => r.trim()).filter(Boolean);
    }

    const event = await Event.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    res.json({ event });
  } catch (err) {
    next(err);
  }
};

exports.deleteEvent = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid event ID format.' });
    }
    const event = await Event.findByIdAndDelete(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    res.json({ message: 'Event deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.registerForEvent = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid event ID format.' });
    }
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    if (new Date() > new Date(event.submissionDeadline)) {
      return res.status(400).json({ message: 'Event registration deadline has passed.' });
    }

    const alreadyRegistered = event.participants.some((p) => String(p) === String(req.user._id));
    if (!alreadyRegistered) {
      event.participants.push(req.user._id);
      await event.save();

      await createNotification({
        io: req.app.get('io'),
        userId: req.user._id,
        actorId: req.user._id,
        skipSelf: false,
        type: 'event_registered',
        title: 'Registered for event',
        message: `You are registered for "${event.title}".`,
        link: `/events/${event._id}`,
        resourceType: 'event',
        resourceId: event._id,
        dedupeKey: `event_reg:${event._id}:${req.user._id}`,
      });

      sendEventRegistrationEmail({
        user: req.user,
        event,
        clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
      }).catch(() => {});
    }
    res.json({ message: 'Registered for event.', event });
  } catch (err) {
    next(err);
  }
};

exports.triggerDeadlineReminders = async (req, res, next) => {
  try {
    const processed = await processUpcomingDeadlineReminders({
      io: req.app.get('io'),
      clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
    });
    res.json({ processed });
  } catch (err) {
    next(err);
  }
};

exports.assignJudges = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid event ID format.' });
    }
    const rawJudges = Array.isArray(req.body?.judges) ? req.body.judges : null;
    if (!rawJudges) {
      return res.status(400).json({ message: 'judges array of user IDs is required.' });
    }
    const uniqueIds = [...new Set(rawJudges.map(String))];
    if (uniqueIds.some((uid) => !isValidObjectId(uid))) {
      return res.status(400).json({ message: 'Invalid judge user ID in list.' });
    }

    const validJudges = await User.find({
      _id: { $in: uniqueIds },
      role: { $in: ['judge', 'organizer'] },
    }).select('_id');
    if (validJudges.length !== uniqueIds.length) {
      return res.status(400).json({ message: 'All assigned users must have judge or organizer role.' });
    }

    const event = await Event.findByIdAndUpdate(
      req.params.id,
      { $set: { judges: uniqueIds } },
      { new: true }
    ).populate('judges', 'name skills photo');
    if (!event) return res.status(404).json({ message: 'Event not found.' });

    res.json({ event });
  } catch (err) {
    next(err);
  }
};

exports.publishResults = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid event ID format.' });
    }
    const published = req.body?.published !== undefined ? Boolean(req.body.published) : true;
    const event = await Event.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          resultsPublished: published,
          ...(published ? { status: 'completed' } : { status: 'judging' }),
        },
      },
      { new: true }
    ).populate('judges', 'name skills photo');
    if (!event) return res.status(404).json({ message: 'Event not found.' });

    res.json({ event });
  } catch (err) {
    next(err);
  }
};
