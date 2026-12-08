require('dotenv').config();
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const User = require('../models/User');
const Event = require('../models/Event');
const Team = require('../models/Team');
const Task = require('../models/Task');
const Submission = require('../models/Submission');
const Message = require('../models/Message');

async function seed() {
  if (process.env.NODE_ENV === 'production') {
    console.error('Refusing to run database seed script when NODE_ENV=production.');
    process.exit(1);
  }
  await connectDB();

  await Promise.all([
    User.deleteMany({}),
    Event.deleteMany({}),
    Team.deleteMany({}),
    Task.deleteMany({}),
    Submission.deleteMany({}),
    Message.deleteMany({}),
  ]);

  const organizer = await User.create({
    name: 'Aarav Mehta',
    email: 'organizer@hacksync.ai',
    password: 'password123',
    role: 'organizer',
    skills: ['Operations', 'Judging', 'Product'],
    bio: 'Lead hackathon organizer and program coordinator.',
    location: 'Bengaluru, IN',
  });

  const judge = await User.create({
    name: 'Dr. Priya Nair',
    email: 'judge@hacksync.ai',
    password: 'password123',
    role: 'judge',
    skills: ['AI/ML', 'System Design', 'Security'],
    bio: 'Principal Engineer & Hackathon Judge.',
    location: 'Hyderabad, IN',
  });

  const leader = await User.create({
    name: 'Ravi Sharma',
    email: 'leader@hacksync.ai',
    password: 'password123',
    role: 'leader',
    skills: ['React', 'Node.js', 'MongoDB', 'TypeScript'],
    bio: 'Full-stack builder leading Team Alpha.',
    location: 'Pune, IN',
  });

  const participant = await User.create({
    name: 'Ananya Verma',
    email: 'student@hacksync.ai',
    password: 'password123',
    role: 'participant',
    skills: ['React', 'Tailwind CSS', 'Figma', 'Python'],
    bio: 'Frontend & UI/UX enthusiast looking for an AI hackathon team.',
    location: 'Delhi, IN',
  });

  const now = Date.now();
  const day = 24 * 60 * 60 * 1000;

  const event1 = await Event.create({
    title: 'Smart Campus Hack 2026',
    description: 'Build AI-powered tools that improve student life, campus sustainability, and collaborative learning.',
    theme: 'Smart Campus & AI',
    rules: [
      'Teams of 1 to 4 members.',
      'All code must be written during the hackathon window.',
      'Submit a public GitHub repo and demo screenshots before the deadline.',
    ],
    startDate: new Date(now - day),
    submissionDeadline: new Date(now + 5 * day),
    maxTeamSize: 4,
    prizePool: '₹50,000 + Cloud Credits',
    participants: [leader._id, participant._id],
    judges: [judge._id],
    createdBy: organizer._id,
  });

  const event2 = await Event.create({
    title: 'FinTech & Security Sprint',
    description: 'Create resilient, privacy-first financial workflows and fraud-detection assistants.',
    theme: 'FinTech & Security',
    rules: ['Max 4 members per team', 'Open-source licenses only'],
    startDate: new Date(now + 10 * day),
    submissionDeadline: new Date(now + 14 * day),
    maxTeamSize: 4,
    prizePool: '₹35,000 + Mentorship',
    participants: [],
    judges: [judge._id],
    createdBy: organizer._id,
  });

  const teamAlpha = await Team.create({
    name: 'Team Alpha',
    description: 'Building CampusPulse AI — real-time study room occupancy & smart schedule assistant.',
    event: event1._id,
    leader: leader._id,
    members: [leader._id],
    lookingForSkills: ['React', 'UI/UX', 'Python'],
    joinRequests: [
      {
        user: participant._id,
        message: 'I work with React, Tailwind, and Figma — would love to help with the UI!',
        status: 'pending',
      },
    ],
    githubRepo: 'https://github.com/hacksync-demo/campuspulse-ai',
    demoScript: '1. Problem -> 2. Live Occupancy Map -> 3. Gemini AI Study Planner',
    designFolder: 'https://figma.com/file/demo-campuspulse',
    docsContent: '# CampusPulse AI\n\nReal-time campus occupancy tracker with Gemini AI scheduling.',
    roadmap: [
      { title: 'Auth & Team Setup', status: 'done', targetDate: 'Day 1' },
      { title: 'Kanban & Chat', status: 'in-progress', targetDate: 'Day 2' },
      { title: 'Gemini Integration & Demo', status: 'planned', targetDate: 'Day 3' },
    ],
  });

  const t1 = await Task.create({
    title: 'Set up JWT HttpOnly auth & RBAC middleware',
    description: 'Implement register, login, logout, and role guards.',
    status: 'done',
    priority: 'high',
    team: teamAlpha._id,
    assignedTo: leader._id,
    createdBy: leader._id,
    subtasks: [
      { title: 'Hash passwords with bcrypt', done: true },
      { title: 'Verify JWT cookie in protect()', done: true },
    ],
  });

  await Task.create({
    title: 'Build Kanban board & AI Task Planner',
    description: 'Connect board columns to Express API and Gemini task generator.',
    status: 'in-progress',
    priority: 'high',
    team: teamAlpha._id,
    assignedTo: leader._id,
    createdBy: leader._id,
    subtasks: [
      { title: 'Create TaskCard component', done: true },
      { title: 'Wire AI Plan Tasks modal', done: false },
    ],
  });

  await Task.create({
    title: 'Prepare submission screenshots & demo video',
    description: 'Capture light/dark UI screens and upload via Cloudinary.',
    status: 'todo',
    priority: 'medium',
    team: teamAlpha._id,
    createdBy: leader._id,
  });

  await Message.create({
    team: teamAlpha._id,
    channel: 'general',
    sender: leader._id,
    text: 'Welcome to Team Alpha! Auth & RBAC are done — moving to the Kanban board next.',
    taskRef: t1._id,
  });

  await Submission.create({
    team: teamAlpha._id,
    event: event1._id,
    title: 'CampusPulse AI',
    description: 'AI-powered campus study room occupancy & smart sprint coordinator built on MERN + Gemini.',
    techStack: ['React', 'Node.js', 'Express', 'MongoDB', 'Gemini AI'],
    githubUrl: 'https://github.com/hacksync-demo/campuspulse-ai',
    demoUrl: 'https://campuspulse-demo.vercel.app',
    score: 91,
    criteriaScores: { innovation: 23, technical: 23, design: 23, impact: 22 },
    feedback: 'Clean architecture, strong security posture, and cohesive Bauhaus UI.',
    scoredBy: judge._id,
  });

  console.log('Seed complete! Demo accounts (password: password123):');
  console.log(' - Organizer: organizer@hacksync.ai');
  console.log(' - Judge:     judge@hacksync.ai');
  console.log(' - Leader:    leader@hacksync.ai');
  console.log(' - Student:   student@hacksync.ai');
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
