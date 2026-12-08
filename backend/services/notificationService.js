const Notification = require('../models/Notification');

/**
 * Create a MongoDB-backed notification and push it strictly to the recipient's
 * authenticated Socket.IO room (`user:<userId>`).
 */
async function createNotification({
  io,
  userId,
  actorId = null,
  type = 'info',
  title,
  message,
  link = '',
  resourceType = 'system',
  resourceId = null,
  dedupeKey = null,
  skipSelf = true,
}) {
  if (!userId || !title || !message) return null;
  if (skipSelf && actorId && String(actorId) === String(userId)) {
    return null;
  }

  try {
    if (dedupeKey) {
      const existingUnread = await Notification.findOne({
        user: userId,
        dedupeKey,
        read: false,
      });
      if (existingUnread) {
        return existingUnread;
      }
    }

    const created = await Notification.create({
      user: userId,
      actor: actorId || null,
      type,
      title: String(title).trim().slice(0, 140),
      message: String(message).trim().slice(0, 500),
      link: String(link || '').trim().slice(0, 300),
      resourceType,
      resourceId: resourceId || null,
      dedupeKey: dedupeKey || null,
      read: false,
    });

    const populated = await Notification.findById(created._id).populate('actor', 'name photo');
    const unreadCount = await Notification.countDocuments({ user: userId, read: false });

    if (io) {
      io.to(`user:${String(userId)}`).emit('notification:new', {
        notification: populated,
        unreadCount,
      });
    }

    return populated;
  } catch (err) {
    console.error('Notification creation error:', err.message);
    return null;
  }
}

async function notifyMany({ userIds = [], ...rest }) {
  const uniqueIds = [...new Set(userIds.filter(Boolean).map((id) => String(id)))];
  return Promise.all(uniqueIds.map((uid) => createNotification({ ...rest, userId: uid })));
}

module.exports = { createNotification, notifyMany };
