require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const jwt = require('jsonwebtoken');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const { errorHandler } = require('./middleware/error');
const Team = require('./models/Team');
const Meeting = require('./models/Meeting');
const User = require('./models/User');

const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const teamRoutes = require('./routes/teamRoutes');
const taskRoutes = require('./routes/taskRoutes');
const eventRoutes = require('./routes/eventRoutes');
const submissionRoutes = require('./routes/submissionRoutes');
const chatRoutes = require('./routes/chatRoutes');
const meetingRoutes = require('./routes/meetingRoutes');
const aiRoutes = require('./routes/aiRoutes');
const adminRoutes = require('./routes/adminRoutes');
const notificationRoutes = require('./routes/notificationRoutes');
const fileRoutes = require('./routes/fileRoutes');
const githubRoutes = require('./routes/githubRoutes');

const app = express();
const server = http.createServer(app);

const clientOrigin = process.env.CLIENT_URL || 'http://localhost:5173';

const io = new Server(server, {
  cors: {
    origin: clientOrigin,
    credentials: true,
  },
});
app.set('io', io);

io.use((socket, next) => {
  try {
    const rawCookie = socket.handshake.headers.cookie || '';
    const tokenPair = rawCookie
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith('token='));
    const token = tokenPair ? decodeURIComponent(tokenPair.slice('token='.length)) : null;
    if (!token) return next(new Error('Unauthorized socket connection'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    socket.userId = decoded.id;
    next();
  } catch {
    next(new Error('Invalid socket session token'));
  }
});

io.on('connection', (socket) => {
  socket.on('team:join', async (teamId) => {
    if (!teamId || !socket.userId) return;
    const isMember = await Team.exists({ _id: teamId, members: socket.userId });
    if (isMember) socket.join(`team:${teamId}`);
  });

  const resolveAuthorizedMeeting = async (meetingId) => {
    if (!meetingId || !socket.userId) return null;
    const meeting = await Meeting.findOne({
      $or: [
        ...(String(meetingId).match(/^[0-9a-fA-F]{24}$/) ? [{ _id: meetingId }] : []),
        { meetingCode: meetingId },
      ],
    });
    if (!meeting) return null;
    const team = await Team.findById(meeting.team);
    const isMember = team?.members.some((m) => String(m) === String(socket.userId));
    if (!isMember) return null;
    return { meeting, team, roomKey: `meeting:${meeting.meetingCode}` };
  };

  socket.on('meeting:join', async ({ meetingId, user }) => {
    const ctx = await resolveAuthorizedMeeting(meetingId);
    if (!ctx) return;
    socket.join(ctx.roomKey);
    socket.to(ctx.roomKey).emit('meeting:user-joined', { socketId: socket.id, user });
    if (ctx.meeting.activePresentation?.fileId) {
      socket.emit('meeting:present', ctx.meeting.activePresentation);
    }
  });

  socket.on('meeting:present', async ({ meetingId, fileId, fileName, fileCategory, slide }) => {
    const ctx = await resolveAuthorizedMeeting(meetingId);
    if (!ctx) return;
    const canPresent =
      String(ctx.meeting.host) === String(socket.userId) ||
      String(ctx.team.leader) === String(socket.userId);
    if (!canPresent) return;

    const payload = {
      fileId: String(fileId || ''),
      fileName: String(fileName || ''),
      fileCategory: String(fileCategory || ''),
      slide: Number(slide) || 1,
      presenterId: String(socket.userId),
    };
    ctx.meeting.activePresentation = payload;
    await ctx.meeting.save();
    io.to(ctx.roomKey).emit('meeting:present', payload);
  });

  socket.on('meeting:stop-present', async ({ meetingId }) => {
    const ctx = await resolveAuthorizedMeeting(meetingId);
    if (!ctx) return;
    const canPresent =
      String(ctx.meeting.host) === String(socket.userId) ||
      String(ctx.team.leader) === String(socket.userId);
    if (!canPresent) return;

    ctx.meeting.activePresentation = { fileId: '', fileName: '', fileCategory: '', slide: 1, presenterId: '' };
    await ctx.meeting.save();
    io.to(ctx.roomKey).emit('meeting:stop-present');
  });

  socket.on('meeting:slide', async ({ meetingId, slide }) => {
    const ctx = await resolveAuthorizedMeeting(meetingId);
    if (!ctx) return;
    const canPresent =
      String(ctx.meeting.host) === String(socket.userId) ||
      String(ctx.team.leader) === String(socket.userId);
    if (!canPresent) return;

    const nextSlide = Math.max(1, Number(slide) || 1);
    if (ctx.meeting.activePresentation?.fileId) {
      ctx.meeting.activePresentation.slide = nextSlide;
      await ctx.meeting.save();
    }
    io.to(ctx.roomKey).emit('meeting:slide', { slide: nextSlide });
  });

  socket.on('meeting:signal', ({ to, signal, user }) => {
    if (to) io.to(to).emit('meeting:signal', { from: socket.id, signal, user });
  });

  socket.on('meeting:chat', async ({ meetingId, message }) => {
    const ctx = await resolveAuthorizedMeeting(meetingId);
    if (!ctx || !socket.rooms.has(ctx.roomKey)) return;
    const text = String(message?.text || '').trim().slice(0, 1000);
    if (!text) return;
    const senderDoc = await User.findById(socket.userId).select('name');
    io.to(ctx.roomKey).emit('meeting:chat', {
      sender: senderDoc?.name || 'Member',
      senderId: String(socket.userId),
      text,
      sentAt: new Date().toISOString(),
    });
  });

  socket.on('whiteboard:draw', ({ teamId, stroke }) => {
    if (teamId) socket.to(`team:${teamId}`).emit('whiteboard:draw', stroke);
  });
});

app.use(helmet());
app.use(
  cors({
    origin: clientOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(mongoSanitize());

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    service: 'HackSync AI Backend',
    integrations: {
      gemini: Boolean(process.env.GEMINI_API_KEY),
      cloudinary: Boolean(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY),
      livekit: Boolean(process.env.LIVEKIT_URL && process.env.LIVEKIT_API_KEY),
      github: Boolean(process.env.GITHUB_TOKEN),
      resend: Boolean(process.env.RESEND_API_KEY),
    },
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/teams', teamRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/submissions', submissionRoutes);
app.use('/api/chat', chatRoutes);
app.use('/api/meetings', meetingRoutes);
app.use('/api/ai', aiRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/files', fileRoutes);
app.use('/api/github', githubRoutes);

app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.originalUrl}` });
});

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  connectDB().then(() => {
    server.listen(PORT, () => {
      console.log(`HackSync AI server running on http://localhost:${PORT}`);
    });
  });
}

module.exports = { app, server };
