const Team = require('../models/Team');
const User = require('../models/User');

function isMember(team, userId) {
  return team.members.some((m) => String(m._id || m) === String(userId));
}

exports.createTeam = async (req, res, next) => {
  try {
    const { name, description, event, lookingForSkills } = req.body;
    if (!name) return res.status(400).json({ message: 'Team name is required.' });

    const skillsArr = Array.isArray(lookingForSkills)
      ? lookingForSkills
      : typeof lookingForSkills === 'string'
      ? lookingForSkills.split(',').map((s) => s.trim()).filter(Boolean)
      : [];

    const team = await Team.create({
      name: name.trim(),
      description: description?.trim() || '',
      event: event || undefined,
      leader: req.user._id,
      members: [req.user._id],
      lookingForSkills: skillsArr,
    });

    if (req.user.role === 'participant') {
      await User.findByIdAndUpdate(req.user._id, { role: 'leader' });
    }

    const populated = await Team.findById(team._id)
      .populate('leader', 'name email skills photo role')
      .populate('members', 'name email skills photo role')
      .populate('event', 'title submissionDeadline');

    res.status(201).json({ team: populated });
  } catch (err) {
    next(err);
  }
};

exports.getTeams = async (req, res, next) => {
  try {
    const { skill, event, mine } = req.query;
    const filter = {};
    if (skill) filter.lookingForSkills = { $in: [new RegExp(skill, 'i')] };
    if (event) filter.event = event;
    if (mine === 'true' && req.user) filter.members = req.user._id;

    const teams = await Team.find(filter)
      .populate('leader', 'name email skills photo')
      .populate('members', 'name email skills photo')
      .populate('event', 'title submissionDeadline')
      .sort('-createdAt');

    res.json({ teams });
  } catch (err) {
    next(err);
  }
};

exports.getTeamById = async (req, res, next) => {
  try {
    const team = await Team.findById(req.params.id)
      .populate('leader', 'name email skills photo role')
      .populate('members', 'name email skills photo role')
      .populate('event', 'title description submissionDeadline startDate')
      .populate('joinRequests.user', 'name email skills bio photo');

    if (!team) return res.status(404).json({ message: 'Team not found.' });
    res.json({ team });
  } catch (err) {
    next(err);
  }
};

exports.requestJoinTeam = async (req, res, next) => {
  try {
    const team = await Team.findById(req.params.id);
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

    team.joinRequests.push({
      user: req.user._id,
      message: req.body.message?.trim() || '',
      status: 'pending',
    });
    await team.save();
    res.status(201).json({ message: 'Join request sent.' });
  } catch (err) {
    next(err);
  }
};

exports.handleJoinRequest = async (req, res, next) => {
  try {
    const { action } = req.body; // 'accepted' | 'rejected'
    if (!['accepted', 'rejected'].includes(action)) {
      return res.status(400).json({ message: 'Action must be accepted or rejected.' });
    }

    const team = await Team.findById(req.params.id);
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    if (String(team.leader) !== String(req.user._id) && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only the team leader can manage join requests.' });
    }

    const request = team.joinRequests.find(
      (r) => String(r.user) === String(req.params.userId) && r.status === 'pending'
    );
    if (!request) {
      return res.status(404).json({ message: 'Pending join request not found.' });
    }

    request.status = action;
    if (action === 'accepted' && !isMember(team, req.params.userId)) {
      team.members.push(req.params.userId);
    }
    await team.save();

    const updated = await Team.findById(team._id)
      .populate('leader', 'name email skills photo')
      .populate('members', 'name email skills photo')
      .populate('joinRequests.user', 'name email skills bio photo');

    res.json({ team: updated });
  } catch (err) {
    next(err);
  }
};

exports.updateWorkspace = async (req, res, next) => {
  try {
    const team = await Team.findById(req.params.id);
    if (!team) return res.status(404).json({ message: 'Team not found.' });
    if (!isMember(team, req.user._id) && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only team members can update the workspace.' });
    }

    const { githubRepo, demoScript, designFolder, docsContent, roadmap } = req.body;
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
