const Team = require('../models/Team');
const User = require('../models/User');
const Event = require('../models/Event');
const Task = require('../models/Task');
const Message = require('../models/Message');
const File = require('../models/File');
const Meeting = require('../models/Meeting');
const Submission = require('../models/Submission');
const { deleteStoredAsset } = require('../config/cloudinary');
const { createNotification } = require('../services/notificationService');
const { sendJoinRequestEmail, sendJoinDecisionEmail } = require('../services/emailService');
const {
  isValidObjectId,
  escapeRegex,
  parsePagination,
  createTeamSchema,
  updateTeamSchema,
  transferLeadershipSchema,
  joinRequestSchema,
  handleJoinRequestSchema,
  updateWorkspaceSchema,
  firstZodMessage,
} = require('../utils/validation');

function isMember(team, userId) {
  return team.members.some((m) => String(m._id || m) === String(userId));
}

const PRIVATE_WORKSPACE_FIELDS = [
  'githubRepo',
  'demoScript',
  'designFolder',
  'docsContent',
  'roadmap',
  'whiteboardStrokes',
];
const PUBLIC_TEAM_SELECTION =
  '-joinRequests -githubRepo -demoScript -designFolder -docsContent -roadmap -whiteboardStrokes';

function toPublicTeam(team) {
  const obj = typeof team.toObject === 'function' ? team.toObject() : { ...team };
  delete obj.joinRequests;
  for (const field of PRIVATE_WORKSPACE_FIELDS) delete obj[field];
  return obj;
}

function parseSkills(lookingForSkills) {
  if (Array.isArray(lookingForSkills)) {
    return lookingForSkills.map((s) => String(s).trim()).filter(Boolean);
  }
  if (typeof lookingForSkills === 'string') {
    return lookingForSkills.split(',').map((s) => s.trim()).filter(Boolean);
  }
  return [];
}

async function syncLeaderRoleAfterLoss(userId) {
  const user = await User.findById(userId).select('role');
  if (!user || user.role !== 'leader') return;
  const stillLeadsAnother = await Team.exists({ leader: userId });
  if (!stillLeadsAnother) {
    await User.findByIdAndUpdate(userId, { role: 'participant' });
  }
}

async function populateAuthorizedTeam(teamId) {
  return Team.findById(teamId)
    .populate('leader', 'name email skills photo role')
    .populate('members', 'name email skills photo role')
    .populate('event', 'title description submissionDeadline startDate maxTeamSize')
    .populate('joinRequests.user', 'name email skills bio photo');
}

exports.createTeam = async (req, res, next) => {
  try {
    const parsed = createTeamSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Team name is required.') });
    }
    const { name, description, event, lookingForSkills } = parsed.data;

    if (event) {
      const eventExists = await Event.exists({ _id: event });
      if (!eventExists) return res.status(404).json({ message: 'Selected event not found.' });
    }

    const team = await Team.create({
      name: name.trim(),
      description: description?.trim() || '',
      event: event || undefined,
      leader: req.user._id,
      members: [req.user._id],
      lookingForSkills: parseSkills(lookingForSkills),
    });

    if (req.user.role === 'participant') {
      await User.findByIdAndUpdate(req.user._id, { role: 'leader' });
    }

    const populated = await Team.findById(team._id)
      .populate('leader', 'name email skills photo role')
      .populate('members', 'name email skills photo role')
      .populate('event', 'title submissionDeadline maxTeamSize');

    res.status(201).json({ team: populated });
  } catch (err) {
    next(err);
  }
};

exports.getTeams = async (req, res, next) => {
  try {
    const { skill, event, mine } = req.query;
    const { page, limit, skip, search } = parsePagination(req.query);
    const filter = {};
    if (skill) filter.lookingForSkills = { $in: [new RegExp(escapeRegex(skill), 'i')] };
    if (search) {
      const rx = new RegExp(escapeRegex(search), 'i');
      filter.$or = [{ name: rx }, { description: rx }];
    }
    if (event) {
      if (!isValidObjectId(event)) {
        return res.status(400).json({ message: 'Invalid event ID format.' });
      }
      filter.event = event;
    }
    if (mine === 'true') {
      if (!req.user) {
        return res.status(401).json({ message: 'Not authorized, please log in.' });
      }
      filter.members = req.user._id;
    }

    const [teams, total] = await Promise.all([
      Team.find(filter)
        .select(PUBLIC_TEAM_SELECTION)
        .populate('leader', 'name skills photo')
        .populate('members', 'name skills photo')
        .populate('event', 'title submissionDeadline maxTeamSize')
        .sort('-createdAt')
        .skip(skip)
        .limit(limit),
      Team.countDocuments(filter),
    ]);

    res.json({
      teams,
      pagination: { page, limit, total, hasMore: skip + teams.length < total },
    });
  } catch (err) {
    next(err);
  }
};

exports.getTeamById = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid team ID format.' });
    }
    const rawTeam = await Team.findById(req.params.id).select('members leader');
    if (!rawTeam) return res.status(404).json({ message: 'Team not found.' });

    const canViewPrivate =
      Boolean(req.user) && (isMember(rawTeam, req.user._id) || req.user.role === 'organizer');
    const memberFields = canViewPrivate ? 'name email skills photo role' : 'name skills photo role';

    const query = Team.findById(req.params.id)
      .populate('leader', memberFields)
      .populate('members', memberFields)
      .populate('event', 'title description submissionDeadline startDate maxTeamSize');

    if (canViewPrivate) {
      query.populate('joinRequests.user', 'name email skills bio photo');
    }

    const team = await query;
    // Team workspace material (docs, roadmap, repo links, whiteboard) is private
    // to members and organizers; non-members receive only the public profile.
    const teamObj = canViewPrivate ? team.toObject() : toPublicTeam(team);

    res.json({ team: teamObj });
  } catch (err) {
    next(err);
  }
};

exports.updateTeam = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid team ID format.' });
    }
    const parsed = updateTeamSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error) });
    }

    const team = await Team.findById(req.params.id);
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    const isLeader = String(team.leader) === String(req.user._id);
    if (!isLeader && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only the team leader or an organizer can edit this team.' });
    }

    const { name, description, lookingForSkills } = parsed.data;
    if (name !== undefined) team.name = name;
    if (description !== undefined) team.description = description;
    if (lookingForSkills !== undefined) team.lookingForSkills = parseSkills(lookingForSkills);

    await team.save();
    const updated = await populateAuthorizedTeam(team._id);
    res.json({ team: updated });
  } catch (err) {
    next(err);
  }
};

exports.deleteTeam = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid team ID format.' });
    }

    const team = await Team.findById(req.params.id);
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    const isLeader = String(team.leader) === String(req.user._id);
    if (!isLeader && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only the team leader or an organizer can delete this team.' });
    }

    const teamId = team._id;
    const formerLeaderId = team.leader;

    const files = await File.find({ team: teamId }).select('+localPath');
    await Promise.allSettled(files.map((fileDoc) => deleteStoredAsset(fileDoc)));

    await Promise.all([
      File.deleteMany({ team: teamId }),
      Task.deleteMany({ team: teamId }),
      Message.deleteMany({ team: teamId }),
      Meeting.deleteMany({ team: teamId }),
      Submission.deleteMany({ team: teamId }),
      team.deleteOne(),
    ]);

    await syncLeaderRoleAfterLoss(formerLeaderId);

    res.json({ message: 'Team deleted.' });
  } catch (err) {
    next(err);
  }
};

exports.leaveTeam = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid team ID format.' });
    }

    const team = await Team.findById(req.params.id);
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    if (!isMember(team, req.user._id)) {
      return res.status(403).json({ message: 'You are not a member of this team.' });
    }

    if (String(team.leader) === String(req.user._id)) {
      return res.status(400).json({
        message:
          team.members.length > 1
            ? 'Transfer leadership to another member before leaving the team.'
            : 'As the sole member and team leader, delete the team instead of leaving.',
      });
    }

    await Team.findByIdAndUpdate(team._id, {
      $pull: { members: req.user._id },
    });
    await Task.updateMany(
      { team: team._id, assignedTo: req.user._id },
      { $unset: { assignedTo: '' } }
    );

    res.json({ message: 'You have left the team.' });
  } catch (err) {
    next(err);
  }
};

exports.removeMember = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: 'Invalid ID format.' });
    }

    const team = await Team.findById(req.params.id);
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    const isLeader = String(team.leader) === String(req.user._id);
    if (!isLeader && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only the team leader or an organizer can remove members.' });
    }

    if (String(team.leader) === String(req.params.userId)) {
      return res.status(400).json({
        message: 'Cannot remove the team leader. Transfer leadership first.',
      });
    }

    if (!isMember(team, req.params.userId)) {
      return res.status(404).json({ message: 'User is not a member of this team.' });
    }

    await Team.findByIdAndUpdate(team._id, {
      $pull: { members: req.params.userId },
    });
    await Task.updateMany(
      { team: team._id, assignedTo: req.params.userId },
      { $unset: { assignedTo: '' } }
    );

    const updated = await populateAuthorizedTeam(team._id);
    await createNotification({
      io: req.app.get('io'),
      userId: req.params.userId,
      actorId: req.user._id,
      type: 'member_removed',
      title: 'Removed from team',
      message: `You were removed from "${team.name}".`,
      link: '/teams',
      resourceType: 'team',
      resourceId: team._id,
    });
    res.json({ team: updated });
  } catch (err) {
    next(err);
  }
};

exports.transferLeadership = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid team ID format.' });
    }
    const parsed = transferLeadershipSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Valid newLeaderId is required.') });
    }

    const { newLeaderId } = parsed.data;
    const team = await Team.findById(req.params.id);
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    const isLeader = String(team.leader) === String(req.user._id);
    if (!isLeader && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only the team leader or an organizer can transfer leadership.' });
    }

    if (String(team.leader) === String(newLeaderId)) {
      return res.status(400).json({ message: 'Selected member is already the team leader.' });
    }

    if (!isMember(team, newLeaderId)) {
      return res.status(400).json({ message: 'New leader must already be a member of the team.' });
    }

    const previousLeaderId = team.leader;
    team.leader = newLeaderId;
    await team.save();

    const newLeader = await User.findById(newLeaderId).select('role');
    if (newLeader && newLeader.role === 'participant') {
      await User.findByIdAndUpdate(newLeaderId, { role: 'leader' });
    }

    await syncLeaderRoleAfterLoss(previousLeaderId);

    const updated = await populateAuthorizedTeam(team._id);
    await createNotification({
      io: req.app.get('io'),
      userId: newLeaderId,
      actorId: req.user._id,
      type: 'leadership_transferred',
      title: 'Team leadership transferred',
      message: `${req.user.name} transferred leadership of "${team.name}" to you.`,
      link: `/teams/${team._id}`,
      resourceType: 'team',
      resourceId: team._id,
    });
    res.json({ team: updated });
  } catch (err) {
    next(err);
  }
};

exports.requestJoinTeam = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid team ID format.' });
    }
    const parsed = joinRequestSchema.safeParse(req.body || {});
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error) });
    }
    const team = await Team.findById(req.params.id).populate('event', 'maxTeamSize');
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    if (isMember(team, req.user._id)) {
      return res.status(400).json({ message: 'You are already a member of this team.' });
    }

    const existing = team.joinRequests.find(
      (r) => String(r.user) === String(req.user._id) && r.status === 'pending'
    );
    if (existing) {
      return res.status(400).json({ message: 'You already have a pending join request.' });
    }

    const maxTeamSize = team.event?.maxTeamSize;
    if (maxTeamSize && team.members.length >= maxTeamSize) {
      return res.status(400).json({ message: `This team has reached its maximum size of ${maxTeamSize} members.` });
    }

    team.joinRequests.push({
      user: req.user._id,
      message: parsed.data.message || '',
      status: 'pending',
    });
    await team.save();
    await createNotification({
      io: req.app.get('io'),
      userId: team.leader,
      actorId: req.user._id,
      type: 'join_request',
      title: 'New join request',
      message: `${req.user.name} requested to join "${team.name}".`,
      link: `/teams/${team._id}/requests`,
      resourceType: 'team',
      resourceId: team._id,
      dedupeKey: `join_req:${team._id}:${req.user._id}`,
    });
    const leaderUser = await User.findById(team.leader).select('name email notificationPreferences');
    if (leaderUser) {
      sendJoinRequestEmail({
        leader: leaderUser,
        applicant: req.user,
        team,
        clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
      }).catch(() => {});
    }
    res.status(201).json({ message: 'Join request sent.' });
  } catch (err) {
    next(err);
  }
};

exports.handleJoinRequest = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.userId)) {
      return res.status(400).json({ message: 'Invalid ID format.' });
    }
    const parsed = handleJoinRequestSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: 'Action must be accepted or rejected.' });
    }
    const { action } = parsed.data; // 'accepted' | 'rejected'

    const team = await Team.findById(req.params.id).populate('event', 'maxTeamSize');
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    if (String(team.leader) !== String(req.user._id) && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only the team leader can manage join requests.' });
    }

    const targetUserId = req.params.userId;
    const pendingReq = team.joinRequests.find(
      (r) => String(r.user) === String(targetUserId) && r.status === 'pending'
    );
    if (!pendingReq) {
      return res.status(404).json({ message: 'Pending join request not found.' });
    }

    if (action === 'rejected') {
      const rejectedTeam = await Team.findOneAndUpdate(
        {
          _id: team._id,
          joinRequests: { $elemMatch: { _id: pendingReq._id, status: 'pending' } },
        },
        { $set: { 'joinRequests.$.status': 'rejected' } },
        { new: true }
      );
      if (!rejectedTeam) {
        return res.status(409).json({ message: 'Join request was already processed.' });
      }
      const updated = await populateAuthorizedTeam(team._id);
      await createNotification({
        io: req.app.get('io'),
        userId: targetUserId,
        actorId: req.user._id,
        type: 'join_rejected',
        title: 'Join request declined',
        message: `Your request to join "${team.name}" was declined.`,
        link: '/teams',
        resourceType: 'team',
        resourceId: team._id,
      });
      const targetUser = await User.findById(targetUserId).select('name email notificationPreferences');
      if (targetUser) {
        sendJoinDecisionEmail({
          user: targetUser,
          team,
          accepted: false,
          clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
        }).catch(() => {});
      }
      return res.json({ team: updated });
    }

    if (isMember(team, targetUserId)) {
      return res.status(400).json({ message: 'User is already a member of this team.' });
    }

    const maxTeamSize = team.event?.maxTeamSize;
    const atomicFilter = {
      _id: team._id,
      joinRequests: { $elemMatch: { _id: pendingReq._id, status: 'pending' } },
      members: { $ne: targetUserId },
      ...(maxTeamSize ? { $expr: { $lt: [{ $size: '$members' }, maxTeamSize] } } : {}),
    };

    const acceptedTeam = await Team.findOneAndUpdate(
      atomicFilter,
      {
        $set: { 'joinRequests.$.status': 'accepted' },
        $addToSet: { members: targetUserId },
      },
      { new: true }
    );

    if (!acceptedTeam) {
      const latest = await Team.findById(team._id).select('members joinRequests');
      if (maxTeamSize && latest && latest.members.length >= maxTeamSize) {
        return res.status(400).json({
          message: `Team has reached the maximum size of ${maxTeamSize} members.`,
        });
      }
      return res.status(409).json({ message: 'Join request could not be accepted because team state changed.' });
    }

    const updated = await populateAuthorizedTeam(team._id);
    await createNotification({
      io: req.app.get('io'),
      userId: targetUserId,
      actorId: req.user._id,
      type: 'join_accepted',
      title: 'Join request accepted',
      message: `You were accepted into "${team.name}".`,
      link: `/teams/${team._id}`,
      resourceType: 'team',
      resourceId: team._id,
    });
    const acceptedUser = await User.findById(targetUserId).select('name email notificationPreferences');
    if (acceptedUser) {
      sendJoinDecisionEmail({
        user: acceptedUser,
        team,
        accepted: true,
        clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
      }).catch(() => {});
    }
    res.json({ team: updated });
  } catch (err) {
    next(err);
  }
};

exports.updateWorkspace = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid team ID format.' });
    }
    const parsed = updateWorkspaceSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error) });
    }

    const team = await Team.findById(req.params.id);
    if (!team) return res.status(404).json({ message: 'Team not found.' });
    if (!isMember(team, req.user._id) && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only team members can update the workspace.' });
    }

    const { githubRepo, demoScript, designFolder, docsContent, roadmap } = parsed.data;
    if (githubRepo !== undefined) team.githubRepo = githubRepo;
    if (demoScript !== undefined) team.demoScript = demoScript;
    if (designFolder !== undefined) team.designFolder = designFolder;
    if (docsContent !== undefined) team.docsContent = docsContent;
    if (Array.isArray(roadmap)) team.roadmap = roadmap;

    await team.save();
    res.json({ team });
  } catch (err) {
    next(err);
  }
};
