const crypto = require('crypto');
const { AccessToken } = require('livekit-server-sdk');
const Meeting = require('../models/Meeting');
const Team = require('../models/Team');
const { notifyMany } = require('../services/notificationService');

const {
  isValidObjectId,
  createMeetingSchema,
  updateMeetingSchema,
  firstZodMessage,
} = require('../utils/validation');

function findMeetingByIdOrCode(id) {
  return Meeting.findOne({
    $or: [
      ...(isValidObjectId(String(id)) ? [{ _id: id }] : []),
      { meetingCode: String(id) },
    ],
  });
}

async function hasTeamAccess(teamId, user) {
  if (!isValidObjectId(String(teamId))) {
    return { error: { status: 400, message: 'Invalid team ID format.' } };
  }
  const team = await Team.findById(teamId);
  if (!team) return { error: { status: 404, message: 'Team not found.' } };
  const isMember = team.members.some((m) => String(m) === String(user._id));
  if (!isMember && user.role !== 'organizer') {
    return { error: { status: 403, message: 'Access denied. Only team members can access this meeting.' } };
  }
  return { team };
}

exports.createMeeting = async (req, res, next) => {
  try {
    const parsed = createMeetingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Team and meeting title are required.') });
    }
    const { team, title, scheduledFor, slidesUrl } = parsed.data;

    const access = await hasTeamAccess(team, req.user);
    if (access.error) return res.status(access.error.status).json({ message: access.error.message });

    const meetingCode = crypto.randomBytes(4).toString('hex');
    const meeting = await Meeting.create({
      team,
      title: title.trim(),
      meetingCode,
      host: req.user._id,
      scheduledFor: scheduledFor || new Date(),
      status: 'live',
      slidesUrl: slidesUrl || '',
    });

    const populated = await Meeting.findById(meeting._id)
      .populate('host', 'name photo')
      .populate('team', 'name');

    await notifyMany({
      io: req.app.get('io'),
      userIds: access.team.members,
      actorId: req.user._id,
      type: 'meeting_started',
      title: 'Live meeting started',
      message: `${req.user.name} started "${meeting.title}" in ${access.team.name}.`,
      link: `/meetings/${meeting.meetingCode}`,
      resourceType: 'meeting',
      resourceId: meeting._id,
    });

    res.status(201).json({ meeting: populated });
  } catch (err) {
    next(err);
  }
};

exports.getMeetingsByTeam = async (req, res, next) => {
  try {
    const access = await hasTeamAccess(req.params.teamId, req.user);
    if (access.error) return res.status(access.error.status).json({ message: access.error.message });

    const meetings = await Meeting.find({ team: req.params.teamId })
      .populate('host', 'name photo')
      .sort('-createdAt');
    res.json({ meetings });
  } catch (err) {
    next(err);
  }
};

exports.getMeeting = async (req, res, next) => {
  try {
    const meeting = await findMeetingByIdOrCode(req.params.id)
      .populate('host', 'name email photo')
      .populate('team', 'name members leader');

    if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });
    const access = await hasTeamAccess(meeting.team._id || meeting.team, req.user);
    if (access.error) return res.status(access.error.status).json({ message: access.error.message });

    res.json({ meeting });
  } catch (err) {
    next(err);
  }
};

exports.updateMeetingNotes = async (req, res, next) => {
  try {
    const parsed = updateMeetingSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error) });
    }
    const { notes, actionItems, status, slidesUrl } = parsed.data;
    const meeting = await findMeetingByIdOrCode(req.params.id);
    if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

    const access = await hasTeamAccess(meeting.team, req.user);
    if (access.error) return res.status(access.error.status).json({ message: access.error.message });

    if (status !== undefined) {
      const canManageLifecycle =
        String(meeting.host) === String(req.user._id) ||
        String(access.team.leader) === String(req.user._id) ||
        req.user.role === 'organizer';
      if (!canManageLifecycle) {
        return res.status(403).json({ message: 'Only the host, team leader, or organizer can change meeting status.' });
      }
      if (meeting.status === 'ended' && status !== 'ended') {
        return res.status(409).json({ message: 'Ended meetings cannot be reopened. Start a new meeting instead.' });
      }
      meeting.status = status;
      if (status === 'ended') {
        meeting.endedAt = meeting.endedAt || new Date();
        meeting.activeParticipants = [];
      }
    }

    if (notes !== undefined) meeting.notes = notes;
    if (Array.isArray(actionItems)) meeting.actionItems = actionItems;
    if (slidesUrl !== undefined) meeting.slidesUrl = slidesUrl;
    await meeting.save();

    if (status === 'ended') {
      const io = req.app.get('io');
      if (io) {
        io.to(`meeting:${meeting.meetingCode}`).emit('meeting:ended', {
          meetingId: String(meeting._id),
          endedAt: meeting.endedAt,
        });
      }
    }

    res.json({ meeting });
  } catch (err) {
    next(err);
  }
};

exports.createLiveKitToken = async (req, res, next) => {
  try {
    const meeting = await findMeetingByIdOrCode(req.params.id);
    if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });
    if (meeting.status === 'ended') {
      return res.status(400).json({ message: 'This meeting has already ended.' });
    }

    const access = await hasTeamAccess(meeting.team, req.user);
    if (access.error) return res.status(access.error.status).json({ message: access.error.message });

    const apiKey = process.env.LIVEKIT_API_KEY;
    const apiSecret = process.env.LIVEKIT_API_SECRET;
    const serverUrl = process.env.LIVEKIT_URL;

    if (!apiKey || !apiSecret || !serverUrl) {
      return res.json({
        configured: false,
        message: 'LiveKit is not configured in backend .env (LIVEKIT_URL, LIVEKIT_API_KEY, LIVEKIT_API_SECRET). Using browser WebRTC fallback.',
      });
    }

    const roomName = `hacksync-${meeting.meetingCode}`;
    const at = new AccessToken(apiKey, apiSecret, {
      identity: String(req.user._id),
      name: req.user.name,
      ttl: '1h',
    });
    at.addGrant({
      roomJoin: true,
      room: roomName,
      canPublish: true,
      canSubscribe: true,
    });

    const token = await at.toJwt();
    res.json({ configured: true, token, serverUrl, roomName });
  } catch (err) {
    next(err);
  }
};

exports.endMeeting = async (req, res, next) => {
  try {
    const meeting = await findMeetingByIdOrCode(req.params.id);
    if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

    const access = await hasTeamAccess(meeting.team, req.user);
    if (access.error) return res.status(access.error.status).json({ message: access.error.message });

    const canEnd =
      String(meeting.host) === String(req.user._id) ||
      String(access.team.leader) === String(req.user._id) ||
      req.user.role === 'organizer';
    if (!canEnd) {
      return res.status(403).json({ message: 'Only the host, team leader, or organizer can end this meeting.' });
    }

    meeting.status = 'ended';
    meeting.endedAt = new Date();
    meeting.activeParticipants = [];
    await meeting.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`meeting:${meeting.meetingCode}`).emit('meeting:ended', {
        meetingId: String(meeting._id),
        endedAt: meeting.endedAt,
      });
    }

    res.json({ meeting });
  } catch (err) {
    next(err);
  }
};
