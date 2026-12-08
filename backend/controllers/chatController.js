const Message = require('../models/Message');
const Team = require('../models/Team');
const { isValidObjectId, chatMessageSchema, firstZodMessage } = require('../utils/validation');

exports.getMessages = async (req, res, next) => {
  try {
    const { teamId } = req.params;
    if (!isValidObjectId(teamId)) {
      return res.status(400).json({ message: 'Invalid team ID format.' });
    }
    const channel = ['general', 'backend', 'frontend', 'design'].includes(req.query.channel)
      ? req.query.channel
      : 'general';
    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    const isMember = team.members.some((m) => String(m) === String(req.user._id));
    if (!isMember && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only team members can view team chat.' });
    }

    const rawLimit = Number(req.query.limit || 50);
    const limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 100 ? rawLimit : 50;
    const filter = { team: teamId, channel };
    if (req.query.before) {
      const beforeDate = new Date(req.query.before);
      if (!Number.isNaN(beforeDate.getTime())) {
        filter.createdAt = { $lt: beforeDate };
      }
    }

    const rows = await Message.find(filter)
      .populate('sender', 'name photo role')
      .populate('taskRef', 'title status')
      .sort('-createdAt')
      .limit(limit + 1);

    const hasMore = rows.length > limit;
    const messages = rows.slice(0, limit).reverse();

    res.json({ messages, hasMore });
  } catch (err) {
    next(err);
  }
};

exports.sendMessage = async (req, res, next) => {
  try {
    const { teamId } = req.params;
    if (!isValidObjectId(teamId)) {
      return res.status(400).json({ message: 'Invalid team ID format.' });
    }
    const parsed = chatMessageSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Message text is required.') });
    }

    const { text, channel = 'general', taskRef = null } = parsed.data;
    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    const isMember = team.members.some((m) => String(m) === String(req.user._id));
    if (!isMember && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only team members can send messages.' });
    }

    const msg = await Message.create({
      team: teamId,
      channel,
      sender: req.user._id,
      text: text.trim(),
      taskRef: taskRef || null,
    });

    const populated = await Message.findById(msg._id)
      .populate('sender', 'name photo role')
      .populate('taskRef', 'title status');

    const io = req.app.get('io');
    if (io) {
      io.to(`team:${teamId}`).emit('chat:message', populated);
    }

    res.status(201).json({ message: populated });
  } catch (err) {
    next(err);
  }
};
