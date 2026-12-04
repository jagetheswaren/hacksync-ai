const User = require('../models/User');
const Team = require('../models/Team');
const Event = require('../models/Event');
const Submission = require('../models/Submission');
const AiLog = require('../models/AiLog');

exports.getStats = async (req, res, next) => {
  try {
    const [usersCount, teamsCount, eventsCount, submissionsCount, aiLogsCount, recentLogs] =
      await Promise.all([
        User.countDocuments(),
        Team.countDocuments(),
        Event.countDocuments(),
        Submission.countDocuments(),
        AiLog.countDocuments(),
        AiLog.find().populate('user', 'name email role').sort('-createdAt').limit(15),
      ]);

    res.json({
      stats: {
        users: usersCount,
        teams: teamsCount,
        events: eventsCount,
        submissions: submissionsCount,
        aiRequests: aiLogsCount,
      },
      recentLogs,
    });
  } catch (err) {
    next(err);
  }
};
