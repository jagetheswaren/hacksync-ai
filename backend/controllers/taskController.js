const Task = require('../models/Task');
const Team = require('../models/Team');
const { createNotification } = require('../services/notificationService');
const {
  isValidObjectId,
  createTaskSchema,
  updateTaskSchema,
  firstZodMessage,
} = require('../utils/validation');

async function verifyTeamMember(teamId, user) {
  if (!isValidObjectId(String(teamId))) {
    return { error: { status: 400, message: 'Invalid team ID format.' } };
  }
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
    const parsed = createTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error, 'Task title and team are required.') });
    }
    const { title, description, status, priority, dueDate, team, assignedTo, subtasks } = parsed.data;

    const check = await verifyTeamMember(team, req.user);
    if (check.error) return res.status(check.error.status).json({ message: check.error.message });

    if (assignedTo && !check.team.members.some((m) => String(m) === String(assignedTo))) {
      return res.status(400).json({ message: 'Assignee must be a member of this team.' });
    }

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
      .populate('assignedTo', 'name photo')
      .populate('createdBy', 'name');

    if (assignedTo) {
      await createNotification({
        io: req.app.get('io'),
        userId: assignedTo,
        actorId: req.user._id,
        type: 'task_assigned',
        title: 'New task assigned',
        message: `${req.user.name} assigned you "${task.title}" in "${check.team.name}".`,
        link: `/teams/${team}/board`,
        resourceType: 'task',
        resourceId: task._id,
        dedupeKey: `task_assign:${task._id}:${assignedTo}`,
      });
    }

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
      .populate('assignedTo', 'name photo')
      .populate('createdBy', 'name')
      .populate('comments.user', 'name photo')
      .sort('-createdAt');
    res.json({ tasks });
  } catch (err) {
    next(err);
  }
};

exports.updateTask = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID format.' });
    }
    const parsed = updateTaskSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ message: firstZodMessage(parsed.error) });
    }

    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    const check = await verifyTeamMember(task.team, req.user);
    if (check.error) return res.status(check.error.status).json({ message: check.error.message });

    const { assignedTo } = parsed.data;
    if (assignedTo && !check.team.members.some((m) => String(m) === String(assignedTo))) {
      return res.status(400).json({ message: 'Assignee must be a member of this team.' });
    }

    const prevAssignee = task.assignedTo ? String(task.assignedTo) : '';
    const fields = ['title', 'description', 'status', 'priority', 'dueDate', 'assignedTo', 'subtasks'];
    fields.forEach((f) => {
      if (parsed.data[f] !== undefined) {
        task[f] = parsed.data[f] === '' ? null : parsed.data[f];
      }
    });
    await task.save();

    const nextAssignee = task.assignedTo ? String(task.assignedTo) : '';
    if (nextAssignee && nextAssignee !== prevAssignee) {
      await createNotification({
        io: req.app.get('io'),
        userId: nextAssignee,
        actorId: req.user._id,
        type: 'task_assigned',
        title: 'Task assigned to you',
        message: `${req.user.name} assigned you "${task.title}" in "${check.team.name}".`,
        link: `/teams/${task.team}/board`,
        resourceType: 'task',
        resourceId: task._id,
        dedupeKey: `task_assign:${task._id}:${nextAssignee}`,
      });
    }

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name photo')
      .populate('createdBy', 'name')
      .populate('comments.user', 'name photo');
    res.json({ task: populated });
  } catch (err) {
    next(err);
  }
};

exports.addComment = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID format.' });
    }
    const text = String(req.body?.text || '').trim();
    if (!text || text.length > 1000) {
      return res.status(400).json({ message: 'Comment text must be between 1 and 1000 characters.' });
    }

    const task = await Task.findById(req.params.id);
    if (!task) return res.status(404).json({ message: 'Task not found.' });

    const check = await verifyTeamMember(task.team, req.user);
    if (check.error) return res.status(check.error.status).json({ message: check.error.message });

    task.comments.push({ user: req.user._id, text });
    await task.save();

    const populated = await Task.findById(task._id)
      .populate('assignedTo', 'name photo')
      .populate('createdBy', 'name')
      .populate('comments.user', 'name photo');
    res.status(201).json({ task: populated });
  } catch (err) {
    next(err);
  }
};

exports.deleteTask = async (req, res, next) => {
  try {
    if (!isValidObjectId(req.params.id)) {
      return res.status(400).json({ message: 'Invalid task ID format.' });
    }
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
