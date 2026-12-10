const User = require('../models/User');
const Team = require('../models/Team');
const Task = require('../models/Task');
const Message = require('../models/Message');
const File = require('../models/File');
const Meeting = require('../models/Meeting');
const Submission = require('../models/Submission');
const Event = require('../models/Event');
const Notification = require('../models/Notification');
const AiLog = require('../models/AiLog');
const Report = require('../models/Report');
const { uploadImageBuffer, deleteStoredAsset } = require('../config/cloudinary');
const { IMAGE_TYPES, validateFileEntry } = require('../utils/fileValidation');
const { isValidObjectId, escapeRegex, parsePagination, updateUserSchema, firstZodMessage } = require('../utils/validation');

exports.getUsers = async (req, res, next) => {
  try {
    const { page, limit, skip, search } = parsePagination(req.query);
    const filter = {};
    if (req.query.role && ['participant', 'leader', 'judge', 'organizer'].includes(req.query.role)) {
      filter.role = req.query.role;
    }
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { email: rx }];
    }

    const [users, total] = await Promise.all([
      User.find(filter).select('-password').sort('-createdAt').skip(skip).limit(limit),
      User.countDocuments(filter),
    ]);
    res.json({
      users,
      pagination: { page, limit, total, hasMore: skip + users.length < total },
    });
  } catch (err) {
    next(err);
  }
};

exports.getUserById = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID format.' });
    }

    const isSelf = String(req.user._id) === String(req.params.id);
    const isOrganizer = req.user.role === 'organizer';
    const projection =
      isSelf || isOrganizer
        ? '-password'
        : '_id name skills bio location availability photo';

    const user = await User.findById(req.params.id).select(projection);
    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

exports.updateUser = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID format.' });
    }

    const isSelf = String(req.user._id) === String(req.params.id);
    const isOrganizer = req.user.role === 'organizer';
    if (!isSelf && !isOrganizer) {
      return res.status(403).json({ message: 'You can only update your own profile.' });
    }

    const parsed = updateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error) });
    }

    const { name, bio, skills, location, availability, role } = parsed.data;
    const updates = {};
    if (name !== undefined) updates.name = name;
    if (bio !== undefined) updates.bio = bio;
    if (location !== undefined) updates.location = location;
    if (availability !== undefined) updates.availability = availability;
    if (skills !== undefined) {
      updates.skills = Array.isArray(skills)
        ? skills.map((s) => String(s).trim()).filter(Boolean)
        : String(skills).split(',').map((s) => s.trim()).filter(Boolean);
    }
    if (role !== undefined && isOrganizer) {
      updates.role = role;
    }

    const user = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    }).select('-password');

    if (!user) return res.status(404).json({ message: 'User not found.' });
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

exports.uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: 'Please attach an image file.' });
    }
    const check = validateFileEntry(req.file, IMAGE_TYPES);
    if (!check.valid) {
      return res.status(400).json({ message: check.message || 'Invalid image file.' });
    }

    const { url } = await uploadImageBuffer(req.file.buffer, req.file.mimetype, 'hacksync/avatars');
    const user = await User.findByIdAndUpdate(
      req.user._id,
      { photo: url },
      { new: true }
    ).select('-password');
    res.json({ user });
  } catch (err) {
    next(err);
  }
};

exports.deleteUser = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid user ID format.' });
    }

    const isSelf = String(req.user._id) === String(req.params.id);
    const isOrganizer = req.user.role === 'organizer';
    if (!isSelf && !isOrganizer) {
      return res.status(403).json({ message: 'Not authorized to delete this user.' });
    }

    const user = await User.findById(req.params.id);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const userId = user._id;
    const deletedTeamIds = [];

    // Reassign leadership or delete solo teams led by the user
    const ledTeams = await Team.find({ leader: userId });
    for (const team of ledTeams) {
      const remainingMembers = team.members.filter((m) => String(m) !== String(userId));
      if (remainingMembers.length > 0) {
        const nextLeaderId = remainingMembers[0];
        team.leader = nextLeaderId;
        team.members = remainingMembers;
        team.joinRequests = team.joinRequests.filter((r) => String(r.user) !== String(userId));
        await team.save();

        const nextLeader = await User.findById(nextLeaderId).select('role');
        if (nextLeader && nextLeader.role === 'participant') {
          await User.findByIdAndUpdate(nextLeaderId, { role: 'leader' });
        }

        await Task.updateMany({ team: team._id, createdBy: userId }, { $set: { createdBy: nextLeaderId } });
        await Meeting.updateMany({ team: team._id, host: userId }, { $set: { host: nextLeaderId } });
      } else {
        deletedTeamIds.push(team._id);
        await team.deleteOne();
      }
    }

    // Remove user from any other teams' members and join requests
    await Team.updateMany(
      { _id: { $nin: deletedTeamIds } },
      {
        $pull: {
          members: userId,
          joinRequests: { user: userId },
        },
      }
    );

    // Reassign task ownership on surviving teams where user was a member (never leave orphan refs)
    const survivingMemberTeams = await Team.find({ _id: { $nin: deletedTeamIds } }).select('leader');
    for (const t of survivingMemberTeams) {
      await Task.updateMany({ team: t._id, createdBy: userId }, { $set: { createdBy: t.leader } });
      await Meeting.updateMany({ team: t._id, host: userId }, { $set: { host: t.leader } });
    }

    // Delete files belonging to deleted teams or uploaded by the user, including stored assets
    const filesToDelete = await File.find({
      $or: [{ uploadedBy: userId }, ...(deletedTeamIds.length ? [{ team: { $in: deletedTeamIds } }] : [])],
    }).select('+localPath');

    await Promise.allSettled(filesToDelete.map((fileDoc) => deleteStoredAsset(fileDoc)));

    const cleanupOps = [
      File.deleteMany({ _id: { $in: filesToDelete.map((f) => f._id) } }),
      Task.updateMany({ assignedTo: userId }, { $unset: { assignedTo: '' } }),
      Message.deleteMany({
        $or: [{ sender: userId }, ...(deletedTeamIds.length ? [{ team: { $in: deletedTeamIds } }] : [])],
      }),
      Event.updateMany({ participants: userId }, { $pull: { participants: userId } }),
      Notification.deleteMany({ user: userId }),
      AiLog.deleteMany({ user: userId }),
    ];

    if (deletedTeamIds.length) {
      cleanupOps.push(
        Task.deleteMany({ team: { $in: deletedTeamIds } }),
        Meeting.deleteMany({ team: { $in: deletedTeamIds } }),
        Submission.deleteMany({ team: { $in: deletedTeamIds } })
      );
    }

    await Promise.all(cleanupOps);
    await user.deleteOne();

    res.json({ message: 'User deleted.' });
  } catch (err) {
    next(err);
  }
};


exports.exportMyData = async (req, res, next) => {
  try {
    const userId = req.user._id;
    const [user, teams, tasks, messages, files, notifications] = await Promise.all([
      User.findById(userId).select('-password -emailVerificationTokenHash -passwordResetTokenHash -githubAccessToken'),
      Team.find({ members: userId }).select('name description event role createdAt'),
      Task.find({ $or: [{ createdBy: userId }, { assignedTo: userId }] }).select('title status priority team createdAt'),
      Message.find({ sender: userId }).select('team channel text createdAt').limit(500),
      File.find({ uploadedBy: userId }).select('originalName fileCategory size team createdAt'),
      Notification.find({ user: userId }).select('type title message read createdAt').limit(200),
    ]);
    res.setHeader('Content-Disposition', 'attachment; filename="hacksync-data-export.json"');
    res.json({
      exportedAt: new Date().toISOString(),
      user,
      teams,
      tasks,
      messages,
      files,
      notifications,
    });
  } catch (err) {
    next(err);
  }
};

exports.reportAbuse = async (req, res, next) => {
  try {
    const { targetType, targetId, team, reason } = req.body || {};
    if (!['message', 'file', 'user'].includes(targetType)) {
      return res.status(400).json({ message: 'Invalid report targetType.' });
    }
    const cleanTargetId = String(targetId || '').trim();
    const cleanReason = String(reason || '').trim().slice(0, 500);
    if (!cleanTargetId || !cleanReason) {
      return res.status(400).json({ message: 'targetId and reason are required.' });
    }
    const report = await Report.create({
      reporter: req.user._id,
      targetType,
      targetId: cleanTargetId,
      team: team && isValidObjectId(String(team)) ? team : null,
      reason: cleanReason,
    });
    res.status(201).json({ report });
  } catch (err) {
    next(err);
  }
};
