const Event = require('../models/Event');
const Team = require('../models/Team');

exports.getEvents = async (req, res, next) => {
  try {
    const events = await Event.find().sort('startDate').populate('createdBy', 'name');
    res.json({ events });
  } catch (err) {
    next(err);
  }
};

exports.getEventById = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id).populate('createdBy', 'name email');
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    const teams = await Team.find({ event: event._id })
      .populate('leader', 'name')
      .populate('members', 'name skills');
    res.json({ event, teams });
  } catch (err) {
    next(err);
  }
};

exports.createEvent = async (req, res, next) => {
  try {
    const { title, description, theme, rules, startDate, submissionDeadline, maxTeamSize, prizePool } = req.body;
    if (!title || !description || !startDate || !submissionDeadline) {
      return res.status(400).json({ message: 'Title, description, startDate, and submissionDeadline are required.' });
    }

    const event = await Event.create({
      title: title.trim(),
      description: description.trim(),
      theme: theme?.trim() || 'Open Innovation',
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
    const event = await Event.findByIdAndUpdate(req.params.id, req.body, {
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
    const event = await Event.findByIdAndDelete(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found.' });
    res.json({ message: 'Event deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.registerForEvent = async (req, res, next) => {
  try {
    const event = await Event.findById(req.params.id);
    if (!event) return res.status(404).json({ message: 'Event not found.' });

    if (!event.participants.some((p) => String(p) === String(req.user._id))) {
      event.participants.push(req.user._id);
      await event.save();
    }
    res.json({ message: 'Registered for event.', event });
  } catch (err) {
    next(err);
  }
};
