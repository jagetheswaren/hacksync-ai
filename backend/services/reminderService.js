const Event = require('../models/Event');
const Team = require('../models/Team');
const User = require('../models/User');
const { notifyMany } = require('./notificationService');
const { sendDeadlineReminderEmail } = require('./emailService');

/**
 * Find active events whose submissionDeadline is within the next 24 hours and
 * whose deadlineReminderSent flag is false, send persistent + socket notifications
 * and emails, and mark deadlineReminderSent = true atomically.
 */
async function processUpcomingDeadlineReminders({ io = null, clientUrl = process.env.CLIENT_URL || 'http://localhost:5173' } = {}) {
  const now = new Date();
  const in24Hours = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const dueEvents = await Event.find({
    submissionDeadline: { $gt: now, $lte: in24Hours },
    deadlineReminderSent: { $ne: true },
  });

  const processed = [];

  for (const ev of dueEvents) {
    // Atomic claim so concurrent instances do not send duplicate reminders
    const claimed = await Event.findOneAndUpdate(
      { _id: ev._id, deadlineReminderSent: { $ne: true } },
      { $set: { deadlineReminderSent: true } },
      { new: true }
    );
    if (!claimed) continue;

    const teams = await Team.find({ event: ev._id }).select('members');
    const recipientIds = new Set((ev.participants || []).map(String));
    for (const t of teams) {
      for (const m of t.members || []) recipientIds.add(String(m));
    }

    const ids = [...recipientIds];
    if (ids.length > 0) {
      await notifyMany({
        io,
        userIds: ids,
        skipSelf: false,
        type: 'info',
        title: '24h submission deadline reminder',
        message: `"${ev.title}" submissions close within 24 hours.`,
        link: `/events/${ev._id}`,
        resourceType: 'event',
        resourceId: ev._id,
        dedupeKey: `deadline_24h:${ev._id}`,
      });

      const users = await User.find({ _id: { $in: ids } }).select('name email notificationPreferences');
      await Promise.allSettled(
        users.map((u) => sendDeadlineReminderEmail({ user: u, event: ev, clientUrl }))
      );
    }

    processed.push({ eventId: String(ev._id), title: ev.title, recipients: ids.length });
  }

  return processed;
}

module.exports = { processUpcomingDeadlineReminders };
