const Task = require('../models/Task');
const Team = require('../models/Team');

async function verifyTeamMember(teamId, user) {
  const team = await Team.findById(teamId);
  if (!team) return { error: { status: 404, message: 'Team not found.' } };
  const member = team.members.some((m) => String(m) === String(user._id));
  if (!member && user.role !== 'organizer') {
    return { error: { status: 403, message: 'Access denied. You are not a member of this team.' } };
  }
  return { team };
}

exports.createTask = async (req, res, next) => {
  try {
    const { title, description, status, priority, dueDate, team, assignedTo, subtasks } = req.body;
    if (!title || !team) {
      return res.status(400).json({ message: 'Task title and team are required.' });
    }

    const check = await verifyTeamMember(team, req.user);
    if (check.error) return res.status(check.error.status).json({ message: check.error.message });

    const task = await Task.create({
      title: title.trim(),
      description: description?.trim() || '',
      status: status || 'todo',
      priority: priority || 'medium',
      dueDate: dueDate || undefined,
      team,
      assignedTo: assignedTo || undefined,
      createdBy: req.user._id,
      subtasks: Array.isArray(subtasks) ? subtasks : [],
    });

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email photo')
      .populate('createdBy', 'name');
    res.status(201).json({ task: populated });
  } catch (err) {
    next(err);
  }
};

exports.getTasks = async (req, res, next) => {
  try {
    const { team } = req.query;
    if (!team) return res.status(400).json({ message: 'Team query parameter is required.' });

    const check = await verifyTeamMember(team, req.user);
    if (check.error) return res.status(check.error.status).json({ message: check.error.message });

    const tasks = await Task.find({ team })
      .populate('assignedTo', 'name email photo')
      .populate('createdBy', 'name')
      .sort('-createdAt');
    res.json({ tasks });
  } catch (err) {
    next(err);
  }
};

exports.updateTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    const check = await verifyTeamMember(task.team, req.user);
    if (check.error) return res.status(check.error.status).json({ message: check.error.message });

    const fields = ['title', 'description', 'status', 'priority', 'dueDate', 'assignedTo', 'subtasks'];
    fields.forEach((f) => {
      if (req.body[f] !== undefined) task[f] = req.body[f];
    });
    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name email photo')
      .populate('createdBy', 'name');
    res.json({ task: populated });
  } catch (err) {
    next(err);
  }
};

exports.deleteTask = async (req, res, next) => {
  try {
    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    const team = await Team.findById(task.team);
    if (!team) return res.status(404).json({ message: 'Team not found.' });

    const isLeader = String(team.leader) === String(req.user._id);
    if (!isLeader && req.user.role !== 'organizer') {
      return res.status(403).json({ message: 'Only the team leader can delete tasks.' });
    }

    await task.deleteOne();
    res.json({ message: 'Task deleted.' });
  } catch (err) {
    next(err);
  }
};
