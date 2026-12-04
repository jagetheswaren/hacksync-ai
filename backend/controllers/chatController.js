const Message = require('../models/Message');
const Team = require('../models/Team');

exports.getMessages = async (req, res, next) => {
  try {
    const { teamId } = req.params;
    const channel = req.query.channel || 'general';
    const team = await Team.findById(teamId);
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    const isMember = team.members.some((m) => String(m) === String(req.user._id));
    if (!isMember && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only team members can view team chat.' });
    }

    const messages = await Message.find({ team: teamId, channel })
      .populate('sender', 'name photo role')
      .populate('taskRef', 'title status')
      .sort('createdAt')
      .limit(100);

    res.json({ messages });
  } catch (err) {
    next(err);
  }
};

exports.sendMessage = async (req, res, next) => {
  try {
    const { teamId } = req.params;
    const { text, channel = 'general', taskRef = null } = req.body;
    if (!text?.trim()) return res.status(400).json({ message: 'Message text is required.' });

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
