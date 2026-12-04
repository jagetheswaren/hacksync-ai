const crypto = require('crypto');
const { AccessToken } = require('livekit-server-sdk');
const Meeting = require('../models/Meeting');
const Team = require('../models/Team');

function findMeetingByIdOrCode(id) {
  return Meeting.findOne({
    $or: [
      ...(String(id).match(/^[0-9a-fA-F]{24}$/) ? [{ _id: id }] : []),
      { meetingCode: id },
    ],
  });
}

async function hasTeamAccess(teamId, user) {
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
    const { team, title, scheduledFor, slidesUrl } = req.body;
    if (!team || !title) {
      return res.status(400).json({ message: 'Team and meeting title are required.' });
    }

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
    const { notes, actionItems, status, slidesUrl } = req.body;
    const meeting = await findMeetingByIdOrCode(req.params.id);
    if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

    const access = await hasTeamAccess(meeting.team, req.user);
    if (access.error) return res.status(access.error.status).json({ message: access.error.message });

    if (notes !== undefined) meeting.notes = notes;
    if (Array.isArray(actionItems)) meeting.actionItems = actionItems;
    if (status !== undefined) meeting.status = status;
    if (slidesUrl !== undefined) meeting.slidesUrl = slidesUrl;
    await meeting.save();

    res.json({ meeting });
  } catch (err) {
    next(err);
  }
};

exports.createLiveKitToken = async (req, res, next) => {
  try {
    const meeting = await findMeetingByIdOrCode(req.params.id);
    if (!meeting) return res.status(404).json({ message: 'Meeting not found.' });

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
