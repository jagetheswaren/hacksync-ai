const Notification = require('../models/Notification');
const { isValidObjectId } = require('../utils/validation');

exports.getNotifications = async (req, res, next) => {
  try {
    const rawPage = Number(req.query.page || 1);
    const rawLimit = Number(req.query.limit || 15);
    const page = Number.isInteger(rawPage) && rawPage >= 1 ? rawPage : 1;
    const limit = Number.isInteger(rawLimit) && rawLimit >= 1 && rawLimit <= 50 ? rawLimit : 15;
    const unreadOnly = req.query.unreadOnly === 'true';

    const filter = { user: req.user._id };
    if (unreadOnly) filter.read = false;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate('actor', 'name photo')
        .sort('-createdAt')
        .skip((page - 1) * limit)
        .limit(limit),
      Notification.countDocuments(filter),
      Notification.countDocuments({ user: req.user._id, read: false }),
    ]);

    res.json({
      notifications,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        hasMore: page * limit < total,
      },
    });
  } catch (err) {
    next(err);
  }
};

exports.getUnreadCount = async (req, res, next) => {
  try {
    const unreadCount = await Notification.countDocuments({ user: req.user._id, read: false });
    res.json({ unreadCount });
  } catch (err) {
    next(err);
  }
};

exports.markAsRead = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid notification ID format.' });
    }

    const existing = await Notification.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Notification not found.' });
    }
    if (String(existing.user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied. You can only modify your own notifications.' });
    }

    if (!existing.read) {
      existing.read = true;
      await existing.save();
    }

    const notification = await Notification.findById(existing._id).populate('actor', 'name photo');
    const unreadCount = await Notification.countDocuments({ user: req.user._id, read: false });
    res.json({ notification, unreadCount });
  } catch (err) {
    next(err);
  }
};

exports.markAllAsRead = async (req, res, next) => {
  try {
    const result = await Notification.updateMany(
      { user: req.user._id, read: false },
      { $set: { read: true } }
    );
    res.json({
      message: 'All notifications marked as read.',
      modifiedCount: result.modifiedCount || 0,
      unreadCount: 0,
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteNotification = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid notification ID format.' });
    }

    const existing = await Notification.findById(req.params.id);
    if (!existing) {
      return res.status(404).json({ message: 'Notification not found.' });
    }
    if (String(existing.user) !== String(req.user._id)) {
      return res.status(403).json({ message: 'Access denied. You can only delete your own notifications.' });
    }

    await existing.deleteOne();
    const unreadCount = await Notification.countDocuments({ user: req.user._id, read: false });
    res.json({ message: 'Notification deleted.', unreadCount });
  } catch (err) {
    next(err);
  }
};
