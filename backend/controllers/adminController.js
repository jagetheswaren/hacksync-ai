const User = require('../models/User');
const Team = require('../models/Team');
const Event = require('../models/Event');
const Submission = require('../models/Submission');
const AiLog = require('../models/AiLog');
const EmailLog = require('../models/EmailLog');
const AuditLog = require('../models/AuditLog');
const Report = require('../models/Report');
const { isValidObjectId } = require('../utils/validation');

exports.getStats = async (req, res, next) => {
  try {
    const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const [
      usersCount,
      teamsCount,
      eventsCount,
      submissionsCount,
      aiLogsCount,
      emailsSent,
      emailsFailed,
      recentLogs,
      recentAudits,
      dailyAiAgg,
      dailySubsAgg,
    ] = await Promise.all([
      User.countDocuments(),
      Team.countDocuments(),
      Event.countDocuments(),
      Submission.countDocuments(),
      AiLog.countDocuments(),
      EmailLog.countDocuments({ status: 'sent' }),
      EmailLog.countDocuments({ status: 'failed' }),
      AiLog.find().populate('user', 'name role').sort('-createdAt').limit(15),
      AuditLog.find().populate('actor', 'name role').sort('-createdAt').limit(15),
      AiLog.aggregate([
        { $match: { createdAt: { $gte: sevenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
      ]),
      Submission.aggregate([
        { $match: { createdAt: { $gte: sevenDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
      ]),
    ]);

    const aiMap = Object.fromEntries(dailyAiAgg.map((d) => [d._id, d.count]));
    const subMap = Object.fromEntries(dailySubsAgg.map((d) => [d._id, d.count]));
    const dailyActivity = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
      const key = d.toISOString().slice(0, 10);
      dailyActivity.push({
        date: key,
        label: d.toLocaleDateString([], { weekday: 'short' }),
        count: (aiMap[key] || 0) + (subMap[key] || 0),
      });
    }

    res.json({
      stats: {
        users: usersCount,
        teams: teamsCount,
        events: eventsCount,
        submissions: submissionsCount,
        aiRequests: aiLogsCount,
        emailsSent,
        emailsFailed,
      },
      dailyActivity,
      recentLogs,
      recentAudits,
    });
  } catch (err) {
    next(err);
  }
};

exports.getAdminTeams = async (req, res, next) => {
  try {
    const teams = await Team.find()
      .populate('leader', 'name email role')
      .populate('event', 'title')
      .sort('-createdAt');
    res.json({ teams });
  } catch (err) {
    next(err);
  }
};

exports.updateUserRole = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID format.' });
    }
    const { role } = req.body;
    if (!['participant', 'leader', 'judge', 'organizer'].includes(role)) {
      return res.status(400).json({ message: 'Invalid role specified.' });
    }
    if (String(req.params.id) === String(req.user._id) && role !== 'organizer') {
      return res.status(400).json({ message: 'Organizers cannot demote their own active session.' });
    }

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { role } },
      { new: true, runValidators: true }
    ).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found.' });

    await AuditLog.create({
      actor: req.user._id,
      action: 'user_role_changed',
      targetType: 'user',
      targetId: String(user._id),
      details: `${user.name} role updated to ${role}`,
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
};

exports.suspendUser = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID format.' });
    }
    if (String(req.params.id) === String(req.user._id)) {
      return res.status(400).json({ message: 'You cannot suspend your own account.' });
    }

    const suspended = Boolean(req.body?.suspended);
    const reason = String(req.body?.reason || '').trim().slice(0, 300);

    const user = await User.findByIdAndUpdate(
      req.params.id,
      { $set: { suspended, suspendedReason: suspended ? reason : '' } },
      { new: true }
    ).select('-password');
    if (!user) return res.status(404).json({ message: 'User not found.' });

    await AuditLog.create({
      actor: req.user._id,
      action: suspended ? 'user_suspended' : 'user_restored',
      targetType: 'user',
      targetId: String(user._id),
      details: suspended ? `${user.name} suspended (${reason || 'policy'})` : `${user.name} restored`,
    });

    res.json({ user });
  } catch (err) {
    next(err);
  }
};

exports.getAuditLogs = async (req, res, next) => {
  try {
    const logs = await AuditLog.find()
      .populate('actor', 'name role')
      .sort('-createdAt')
      .limit(50);
    res.json({ logs });
  } catch (err) {
    next(err);
  }
};


exports.getReports = async (req, res, next) => {
  try {
    const reports = await Report.find()
      .populate('reporter', 'name email role')
      .populate('reviewedBy', 'name role')
      .sort('-createdAt')
      .limit(100);
    res.json({ reports });
  } catch (err) {
    next(err);
  }
};

exports.updateReport = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid report ID format.' });
    }
    const { status, resolutionNote } = req.body || {};
    if (!['open', 'reviewed', 'resolved', 'dismissed'].includes(status)) {
      return res.status(400).json({ message: 'Invalid report status.' });
    }
    const report = await Report.findByIdAndUpdate(
      req.params.id,
      {
        $set: {
          status,
          resolutionNote: String(resolutionNote || '').trim().slice(0, 500),
          reviewedBy: req.user._id,
        },
      },
      { new: true }
    ).populate('reporter', 'name email role');
    if (!report) return res.status(404).json({ message: 'Report not found.' });
    res.json({ report });
  } catch (err) {
    next(err);
  }
};
