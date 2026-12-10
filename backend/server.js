require('dotenv').config();
const http = require('http');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const { Server } = require('socket.io');

const connectDB = require('./config/db');
const { errorHandler } = require('./middleware/error');
const { isTokenVersionValid } = require('./middleware/auth');
const { processUpcomingDeadlineReminders } = require('./services/reminderService');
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
app.set('trust proxy', 1);
const server = http.createServer(app);

const rawClientOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);
const primaryClientUrl = rawClientOrigins[0] || 'http://localhost:5173';
const allowedOrigins = new Set(
  rawClientOrigins
    .map((u) => {
      try {
        return new URL(u).origin;
      } catch {
        return u;
      }
    })
    .filter(Boolean)
);
const corsOriginCheck = (origin, cb) => {
  if (!origin || allowedOrigins.has(origin)) return cb(null, true);
  return cb(null, false);
};

const io = new Server(server, {
  cors: {
    origin: corsOriginCheck,
    credentials: true,
  },
});
app.set('io', io);

io.use(async (socket, next) => {
  try {
    const rawCookie = socket.handshake.headers.cookie || '';
    const tokenPair = rawCookie
      .split(';')
      .map((c) => c.trim())
      .find((c) => c.startsWith('token='));
    const token = tokenPair ? decodeURIComponent(tokenPair.slice('token='.length)) : null;
    if (!token) return next(new Error('Unauthorized socket connection'));
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('suspended tokenVersion');
    if (!user || user.suspended || !isTokenVersionValid(decoded, user)) {
      return next(new Error('Unauthorized or revoked socket session'));
    }
    socket.userId = decoded.id;
    next();
  } catch {
    next(new Error('Invalid socket session token'));
  }
});

const WHITEBOARD_WINDOW_MS = 1000;
const WHITEBOARD_MAX_EVENTS = 60;
const WHITEBOARD_MAX_PAYLOAD_BYTES = 256;
const WHITEBOARD_MAX_COORD = 2000;

io.on('connection', (socket) => {
  let wbWindowStart = Date.now();
  let wbEventCount = 0;
  let chatWindowStart = Date.now();
  let chatEventCount = 0;
  let sigWindowStart = Date.now();
  let sigEventCount = 0;

  if (socket.userId) {
    socket.join(`user:${String(socket.userId)}`);
  }

  socket.on('team:join', async (teamId) => {
    try {
      if (typeof teamId !== 'string' || !/^[0-9a-fA-F]{24}$/.test(teamId) || !socket.userId) return;
      const isMember = await Team.exists({ _id: teamId, members: socket.userId });
      if (isMember) socket.join(`team:${teamId}`);
    } catch {
      // Ignore malformed team join requests
    }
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

  socket.on('meeting:join', async ({ meetingId, user } = {}) => {
    try {
      const ctx = await resolveAuthorizedMeeting(meetingId);
      if (!ctx) return;
      socket.join(ctx.roomKey);
      socket.activeMeetingCode = ctx.meeting.meetingCode;

      const userDoc = await User.findById(socket.userId).select('name');
      const displayName = userDoc?.name || String(user || 'Member');
      await Meeting.updateOne(
        { _id: ctx.meeting._id },
        { $pull: { activeParticipants: { user: socket.userId } } }
      );
      const updatedMeeting = await Meeting.findByIdAndUpdate(
        ctx.meeting._id,
        {
          $push: {
            activeParticipants: {
              user: socket.userId,
              name: displayName,
              joinedAt: new Date(),
            },
          },
        },
        { new: true }
      ).select('activeParticipants');

      socket.to(ctx.roomKey).emit('meeting:user-joined', { socketId: socket.id, user: displayName });
      io.to(ctx.roomKey).emit('meeting:participants', {
        participants: updatedMeeting?.activeParticipants || [],
      });
      if (ctx.meeting.activePresentation?.fileId) {
        socket.emit('meeting:present', ctx.meeting.activePresentation);
      }
    } catch {
      // Ignore malformed meeting join requests
    }
  });

  socket.on('disconnect', async () => {
    if (!socket.activeMeetingCode || !socket.userId) return;
    try {
      const updated = await Meeting.findOneAndUpdate(
        { meetingCode: socket.activeMeetingCode },
        { $pull: { activeParticipants: { user: socket.userId } } },
        { new: true }
      ).select('activeParticipants meetingCode');
      if (updated) {
        io.to(`meeting:${updated.meetingCode}`).emit('meeting:participants', {
          participants: updated.activeParticipants || [],
        });
      }
    } catch {
      // Ignore cleanup errors on disconnect
    }
  });

  socket.on('meeting:present', async ({ meetingId, fileId, fileName, fileCategory, slide } = {}) => {
    try {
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
    } catch {
      // Ignore malformed presentation requests
    }
  });

  socket.on('meeting:stop-present', async ({ meetingId } = {}) => {
    try {
      const ctx = await resolveAuthorizedMeeting(meetingId);
      if (!ctx) return;
      const canPresent =
        String(ctx.meeting.host) === String(socket.userId) ||
        String(ctx.team.leader) === String(socket.userId);
      if (!canPresent) return;

      ctx.meeting.activePresentation = { fileId: '', fileName: '', fileCategory: '', slide: 1, presenterId: '' };
      await ctx.meeting.save();
      io.to(ctx.roomKey).emit('meeting:stop-present');
    } catch {
      // Ignore malformed stop-present requests
    }
  });

  socket.on('meeting:slide', async ({ meetingId, slide } = {}) => {
    try {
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
    } catch {
      // Ignore malformed slide requests
    }
  });

  socket.on('meeting:signal', ({ to, signal, user } = {}) => {
    const sigNow = Date.now();
    if (sigNow - sigWindowStart >= 5000) { sigWindowStart = sigNow; sigEventCount = 0; }
    sigEventCount += 1;
    if (sigEventCount > 60) return;
    if (typeof to !== 'string' || !to) return;
    const targetSocket = io.sockets.sockets.get(to);
    if (!targetSocket) return;
    const sharedMeetingRoom = Array.from(socket.rooms).some(
      (room) => room.startsWith('meeting:') && targetSocket.rooms.has(room)
    );
    if (!sharedMeetingRoom) return;
    io.to(to).emit('meeting:signal', { from: socket.id, signal, user });
  });

  socket.on('meeting:chat', async ({ meetingId, message } = {}) => {
    try {
      const cNow = Date.now();
      if (cNow - chatWindowStart >= 10000) { chatWindowStart = cNow; chatEventCount = 0; }
      chatEventCount += 1;
      if (chatEventCount > 10) return;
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
    } catch {
      // Ignore malformed chat requests
    }
  });

  socket.on('whiteboard:draw', (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    if (!payload || typeof payload !== 'object') {
      return reply({ ok: false, message: 'Invalid whiteboard payload.' });
    }

    const { teamId, stroke } = payload;
    if (typeof teamId !== 'string' || !/^[0-9a-fA-F]{24}$/.test(teamId)) {
      return reply({ ok: false, message: 'Invalid team ID.' });
    }
    if (!socket.rooms.has(`team:${teamId}`)) {
      return reply({ ok: false, message: 'Forbidden: join the team room first.' });
    }

    const now = Date.now();
    if (now - wbWindowStart >= WHITEBOARD_WINDOW_MS) {
      wbWindowStart = now;
      wbEventCount = 0;
    }
    wbEventCount += 1;
    if (wbEventCount > WHITEBOARD_MAX_EVENTS) {
      return reply({ ok: false, message: 'Whiteboard rate limit exceeded.' });
    }

    if (!stroke || typeof stroke !== 'object' || Array.isArray(stroke)) {
      return reply({ ok: false, message: 'Invalid stroke object.' });
    }

    let serializedSize = 0;
    try {
      serializedSize = Buffer.byteLength(JSON.stringify(stroke), 'utf8');
    } catch {
      return reply({ ok: false, message: 'Unserializable stroke.' });
    }
    if (serializedSize > WHITEBOARD_MAX_PAYLOAD_BYTES) {
      return reply({ ok: false, message: 'Stroke payload too large.' });
    }

    const { x, y } = stroke;
    if (
      typeof x !== 'number' ||
      typeof y !== 'number' ||
      !Number.isFinite(x) ||
      !Number.isFinite(y) ||
      x < 0 ||
      x > WHITEBOARD_MAX_COORD ||
      y < 0 ||
      y > WHITEBOARD_MAX_COORD
    ) {
      return reply({ ok: false, message: 'Stroke coordinates out of bounds.' });
    }

    const cleanStroke = { x: Math.round(x), y: Math.round(y) };
    Team.updateOne(
      { _id: teamId },
      { $push: { whiteboardStrokes: { $each: [cleanStroke], $slice: -2000 } } }
    ).catch(() => {});
    socket.to(`team:${teamId}`).emit('whiteboard:draw', cleanStroke);
    return reply({ ok: true });
  });

  socket.on('whiteboard:clear', (payload, ack) => {
    const reply = typeof ack === 'function' ? ack : () => {};
    const teamId = payload?.teamId;
    if (typeof teamId !== 'string' || !/^[0-9a-fA-F]{24}$/.test(teamId)) {
      return reply({ ok: false, message: 'Invalid team ID.' });
    }
    if (!socket.rooms.has(`team:${teamId}`)) {
      return reply({ ok: false, message: 'Forbidden: join the team room first.' });
    }
    Team.updateOne({ _id: teamId }, { $set: { whiteboardStrokes: [] } }).catch(() => {});
    socket.to(`team:${teamId}`).emit('whiteboard:clear');
    return reply({ ok: true });
  });
});

app.use(helmet());
app.use(
  cors({
    origin: corsOriginCheck,
    credentials: true,
  })
);
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());
app.use(mongoSanitize());

// In production, cross-site cookies use SameSite=none; enforce Origin/Referer match on state-changing requests
app.use((req, res, next) => {
  if (process.env.NODE_ENV !== 'production') return next();
  if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();

  const originHeader = req.get('origin');
  let requestOrigin = originHeader || '';
  if (!requestOrigin && req.get('referer')) {
    try {
      requestOrigin = new URL(req.get('referer')).origin;
    } catch {
      requestOrigin = '';
    }
  }

  if (!requestOrigin || !allowedOrigins.has(requestOrigin)) {
    return res.status(403).json({ message: 'Forbidden: invalid or missing request origin.' });
  }
  return next();
});

app.get('/api/health', (req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.json({
    status: 'ok',
    service: 'HackSync AI Backend',
    database: dbConnected ? 'connected' : 'disconnected',
    integrations: {
      gemini: Boolean(process.env.GEMINI_API_KEY),
      cloudinary: Boolean(
        process.env.CLOUDINARY_CLOUD_NAME &&
          process.env.CLOUDINARY_API_KEY &&
          process.env.CLOUDINARY_API_SECRET
      ),
      livekit: Boolean(
        process.env.LIVEKIT_URL &&
          process.env.LIVEKIT_API_KEY &&
          process.env.LIVEKIT_API_SECRET
      ),
      github: Boolean(process.env.GITHUB_TOKEN || (process.env.GITHUB_CLIENT_ID && process.env.GITHUB_CLIENT_SECRET)),
      resend: Boolean(process.env.RESEND_API_KEY),
      sentry: Boolean(process.env.SENTRY_DSN),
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

function validateProductionEnv() {
  if (process.env.NODE_ENV !== 'production') return;
  const missing = [];
  if (!process.env.MONGO_URI) missing.push('MONGO_URI');
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.includes('replace_with')) {
    missing.push('JWT_SECRET');
  }
  if (!process.env.CLIENT_URL) missing.push('CLIENT_URL');
  if (process.env.ALLOW_LOCAL_UPLOADS !== 'true') {
    if (!process.env.CLOUDINARY_CLOUD_NAME) missing.push('CLOUDINARY_CLOUD_NAME');
    if (!process.env.CLOUDINARY_API_KEY) missing.push('CLOUDINARY_API_KEY');
    if (!process.env.CLOUDINARY_API_SECRET) missing.push('CLOUDINARY_API_SECRET');
  }
  if (missing.length > 0) {
    console.error(`Missing required production environment variables: ${missing.join(', ')}`);
    process.exit(1);
  }
}

const PORT = process.env.PORT || 5000;

if (require.main === module) {
  validateProductionEnv();
  connectDB().then(() => {
    server.listen(PORT, () => {
      console.log(`HackSync AI server running on http://localhost:${PORT}`);
    });
    const reminderInterval = setInterval(() => {
      processUpcomingDeadlineReminders({ io, clientUrl: primaryClientUrl }).catch((err) => {
        console.error('Deadline reminder job error:', err.message);
      });
    }, 15 * 60 * 1000);
    reminderInterval.unref();
  });
}

module.exports = { app, server };
