const DEMO_USERS = [
  {
    _id: 'u_leader',
    name: 'Ravi Sharma',
    email: 'leader@hacksync.ai',
    role: 'leader',
    skills: ['React', 'Node.js', 'MongoDB', 'TypeScript'],
    bio: 'Full-stack builder leading Team Alpha.',
    location: 'Pune, IN',
    availability: 'Available',
  },
  {
    _id: 'u_student',
    name: 'Ananya Verma',
    email: 'student@hacksync.ai',
    role: 'participant',
    skills: ['React', 'Tailwind CSS', 'Figma', 'Python'],
    bio: 'Frontend & UI/UX enthusiast.',
    location: 'Delhi, IN',
    availability: 'Available',
  },
  {
    _id: 'u_organizer',
    name: 'Aarav Mehta',
    email: 'organizer@hacksync.ai',
    role: 'organizer',
    skills: ['Operations', 'Judging', 'Product'],
    bio: 'Lead hackathon organizer.',
    location: 'Bengaluru, IN',
    availability: 'Available',
  },
  {
    _id: 'u_judge',
    name: 'Dr. Priya Nair',
    email: 'judge@hacksync.ai',
    role: 'judge',
    skills: ['AI/ML', 'System Design', 'Security'],
    bio: 'Principal Engineer & Judge.',
    location: 'Hyderabad, IN',
    availability: 'Available',
  },
];

const now = Date.now();
const day = 86400000;

const state = {
  currentUser: null,
  events: [
    {
      _id: 'ev_1',
      title: 'Smart Campus Hack 2026',
      description: 'Build AI-powered tools that improve student life, campus sustainability, and collaborative learning.',
      theme: 'Smart Campus & AI',
      rules: ['Teams of 1 to 4 members.', 'Original work written during the hackathon.', 'Submit GitHub repo & demo screenshots before deadline.'],
      startDate: new Date(now - day).toISOString(),
      submissionDeadline: new Date(now + 5 * day).toISOString(),
      maxTeamSize: 4,
      prizePool: '₹50,000 + Cloud Credits',
      participants: ['u_leader', 'u_student'],
    },
    {
      _id: 'ev_2',
      title: 'FinTech & Security Sprint',
      description: 'Create resilient, privacy-first financial workflows and fraud-detection assistants.',
      theme: 'FinTech & Security',
      rules: ['Max 4 members per team', 'Open-source licenses only'],
      startDate: new Date(now + 10 * day).toISOString(),
      submissionDeadline: new Date(now + 14 * day).toISOString(),
      maxTeamSize: 4,
      prizePool: '₹35,000 + Mentorship',
      participants: [],
    },
  ],
  teams: [
    {
      _id: 'team_alpha',
      name: 'Team Alpha',
      description: 'Building CampusPulse AI — real-time study room occupancy & smart schedule assistant.',
      event: { _id: 'ev_1', title: 'Smart Campus Hack 2026', submissionDeadline: new Date(now + 5 * day).toISOString() },
      leader: DEMO_USERS[0],
      members: [DEMO_USERS[0], DEMO_USERS[1]],
      lookingForSkills: ['React', 'UI/UX', 'Python'],
      joinRequests: [],
      githubRepo: 'https://github.com/jagetheswaren/hacksync-ai',
      docsContent: '# CampusPulse AI\n\nReal-time campus occupancy tracker with Gemini AI scheduling.',
    },
    {
      _id: 'team_nova',
      name: 'Team Nova',
      description: 'Peer-to-peer student notes exchange with AI flashcard synthesis.',
      event: { _id: 'ev_1', title: 'Smart Campus Hack 2026', submissionDeadline: new Date(now + 5 * day).toISOString() },
      leader: DEMO_USERS[1],
      members: [DEMO_USERS[1]],
      lookingForSkills: ['Node.js', 'MongoDB', 'AI'],
      joinRequests: [],
      githubRepo: '',
      docsContent: '',
    },
  ],
  tasks: [
    {
      _id: 'tk_1',
      title: 'Set up JWT HttpOnly auth & RBAC middleware',
      description: 'Implement register, login, logout, and role guards.',
      status: 'done',
      priority: 'high',
      team: 'team_alpha',
      assignedTo: DEMO_USERS[0],
      subtasks: [
        { title: 'Hash passwords with bcrypt', done: true },
        { title: 'Verify JWT cookie in protect()', done: true },
      ],
    },
    {
      _id: 'tk_2',
      title: 'Build Kanban board & AI Task Planner',
      description: 'Connect board columns to Express API and Gemini task generator.',
      status: 'in-progress',
      priority: 'high',
      team: 'team_alpha',
      assignedTo: DEMO_USERS[1],
      subtasks: [
        { title: 'Create TaskCard component', done: true },
        { title: 'Wire AI Plan Tasks modal', done: false },
      ],
    },
    {
      _id: 'tk_3',
      title: 'Prepare submission screenshots & demo video',
      description: 'Capture light/dark UI screens and upload via Cloudinary.',
      status: 'todo',
      priority: 'medium',
      team: 'team_alpha',
      assignedTo: null,
      subtasks: [],
    },
  ],
  submissions: [
    {
      _id: 'sub_1',
      team: { _id: 'team_alpha', name: 'Team Alpha' },
      event: { _id: 'ev_1', title: 'Smart Campus Hack 2026' },
      title: 'CampusPulse AI',
      description: 'AI-powered campus study room occupancy & smart sprint coordinator built on MERN + Gemini.',
      techStack: ['React', 'Node.js', 'Express', 'MongoDB', 'Gemini AI'],
      githubUrl: 'https://github.com/jagetheswaren/hacksync-ai',
      demoUrl: 'https://jagetheswaren.github.io/hacksync-ai/',
      images: [],
      score: 91,
      feedback: 'Clean Bauhaus UI, strong RBAC, and complete full-stack workflow.',
    },
  ],
  messages: [
    {
      _id: 'msg_1',
      team: 'team_alpha',
      channel: 'general',
      sender: DEMO_USERS[0],
      text: 'Welcome to Team Alpha! Auth & RBAC are verified — moving to LiveKit & submissions next.',
      createdAt: new Date(now - 3600000).toISOString(),
    },
  ],
  meetings: [
    {
      _id: 'meet_1',
      team: { _id: 'team_alpha', name: 'Team Alpha', leader: 'u_leader' },
      title: 'Sprint Sync & Pitch Dry Run',
      meetingCode: 'demo2026',
      host: DEMO_USERS[0],
      status: 'live',
      notes: '1. Verify camera & screen share\n2. Review slides 1-5',
    },
  ],
  files: [],
};

function ok(config, data, status = 200) {
  return { data, status, statusText: 'OK', headers: {}, config };
}

function err(config, status, message) {
  const error = new Error(message);
  error.response = { status, data: { message } };
  return Promise.reject(error);
}

export async function handleDemoRequest(config) {
  const method = (config.method || 'get').toUpperCase();
  const rawUrl = (config.url || '').split('?')[0];
  const queryStr = (config.url || '').split('?')[1] || '';
  const body = typeof config.data === 'string' ? JSON.parse(config.data || '{}') : config.data || {};

  // Auth
  if (rawUrl === '/auth/me' && method === 'GET') {
    const saved = localStorage.getItem('hacksync_demo_user');
    if (saved && !state.currentUser) state.currentUser = JSON.parse(saved);
    return state.currentUser ? ok(config, { user: state.currentUser }) : err(config, 401, 'Not logged in');
  }
  if (rawUrl === '/auth/login' && method === 'POST') {
    const found = DEMO_USERS.find((u) => u.email.toLowerCase() === String(body.email || '').toLowerCase());
    if (!found || body.password !== 'password123') return err(config, 401, 'Invalid email or password (demo password: password123).');
    state.currentUser = found;
    localStorage.setItem('hacksync_demo_user', JSON.stringify(found));
    return ok(config, { user: found });
  }
  if (rawUrl === '/auth/register' && method === 'POST') {
    const created = {
      _id: `u_${Date.now()}`,
      name: body.name || 'Participant',
      email: body.email,
      role: 'participant',
      skills: String(body.skills || '').split(',').map((s) => s.trim()).filter(Boolean),
      bio: '',
      location: '',
      availability: 'Available',
    };
    DEMO_USERS.push(created);
    state.currentUser = created;
    localStorage.setItem('hacksync_demo_user', JSON.stringify(created));
    return ok(config, { user: created }, 201);
  }
  if (rawUrl === '/auth/logout' && method === 'POST') {
    state.currentUser = null;
    localStorage.removeItem('hacksync_demo_user');
    return ok(config, { message: 'Logged out' });
  }

  // Events
  if (rawUrl === '/events' && method === 'GET') return ok(config, { events: state.events });
  if (rawUrl === '/events' && method === 'POST') {
    const ev = { _id: `ev_${Date.now()}`, ...body, rules: [], participants: [] };
    state.events.unshift(ev);
    return ok(config, { event: ev }, 201);
  }
  if (/^\/events\/[^/]+$/.test(rawUrl) && method === 'GET') {
    const id = rawUrl.split('/')[2];
    const event = state.events.find((e) => e._id === id) || state.events[0];
    return ok(config, { event, teams: state.teams });
  }
  if (/^\/events\/[^/]+\/register$/.test(rawUrl) && method === 'POST') {
    const id = rawUrl.split('/')[2];
    const event = state.events.find((e) => e._id === id);
    if (event && state.currentUser && !event.participants.includes(state.currentUser._id)) {
      event.participants.push(state.currentUser._id);
    }
    return ok(config, { event });
  }

  // Teams
  if (rawUrl === '/teams' && method === 'GET') {
    if (queryStr.includes('mine=true') && state.currentUser) {
      const mine = state.teams.filter((t) => t.members.some((m) => m._id === state.currentUser._id));
      return ok(config, { teams: mine });
    }
    return ok(config, { teams: state.teams });
  }
  if (rawUrl === '/teams' && method === 'POST') {
    const t = {
      _id: `team_${Date.now()}`,
      name: body.name,
      description: body.description || '',
      event: state.events[0],
      leader: state.currentUser || DEMO_USERS[0],
      members: [state.currentUser || DEMO_USERS[0]],
      lookingForSkills: body.lookingForSkills || ['React'],
      joinRequests: [],
    };
    state.teams.unshift(t);
    return ok(config, { team: t }, 201);
  }
  if (/^\/teams\/[^/]+$/.test(rawUrl) && method === 'GET') {
    const id = rawUrl.split('/')[2];
    const team = state.teams.find((t) => t._id === id) || state.teams[0];
    return ok(config, { team });
  }
  if (/^\/teams\/[^/]+\/join$/.test(rawUrl) && method === 'POST') {
    return ok(config, { message: 'Join request sent (demo mode).' }, 201);
  }
  if (/^\/teams\/[^/]+\/requests\/[^/]+$/.test(rawUrl) && method === 'PUT') {
    const teamId = rawUrl.split('/')[2];
    const team = state.teams.find((t) => t._id === teamId) || state.teams[0];
    return ok(config, { team });
  }
  if (/^\/teams\/[^/]+\/workspace$/.test(rawUrl) && method === 'PUT') {
    const teamId = rawUrl.split('/')[2];
    state.teams = state.teams.map((t) => (t._id === teamId ? { ...t, ...body } : t));
    return ok(config, { team: state.teams.find((t) => t._id === teamId) || state.teams[0] });
  }

  // Tasks
  if (rawUrl === '/tasks' && method === 'GET') {
    return ok(config, { tasks: state.tasks });
  }
  if (rawUrl === '/tasks' && method === 'POST') {
    const tk = { _id: `tk_${Date.now()}`, status: 'todo', priority: 'medium', subtasks: [], ...body };
    state.tasks.unshift(tk);
    return ok(config, { task: tk }, 201);
  }
  if (/^\/tasks\/[^/]+$/.test(rawUrl) && method === 'PUT') {
    const id = rawUrl.split('/')[2];
    state.tasks = state.tasks.map((t) => (t._id === id ? { ...t, ...body } : t));
    return ok(config, { task: state.tasks.find((t) => t._id === id) });
  }
  if (/^\/tasks\/[^/]+$/.test(rawUrl) && method === 'DELETE') {
    const id = rawUrl.split('/')[2];
    state.tasks = state.tasks.filter((t) => t._id !== id);
    return ok(config, { message: 'Deleted' });
  }

  // Chat
  if (/^\/chat\/[^/]+$/.test(rawUrl) && method === 'GET') {
    return ok(config, { messages: state.messages });
  }
  if (/^\/chat\/[^/]+$/.test(rawUrl) && method === 'POST') {
    const m = {
      _id: `msg_${Date.now()}`,
      sender: state.currentUser || DEMO_USERS[0],
      text: body.text,
      channel: body.channel || 'general',
      createdAt: new Date().toISOString(),
    };
    state.messages.push(m);
    return ok(config, { message: m }, 201);
  }

  // Submissions
  if (rawUrl === '/submissions' && method === 'GET') return ok(config, { submissions: state.submissions });
  if (/^\/submissions\/[^/]+\/score$/.test(rawUrl) && method === 'PUT') {
    const id = rawUrl.split('/')[2];
    state.submissions = state.submissions.map((s) => (s._id === id ? { ...s, ...body } : s));
    return ok(config, { submission: state.submissions.find((s) => s._id === id) });
  }

  // Meetings & Files
  if (rawUrl === '/meetings' && method === 'POST') {
    const m = {
      _id: `meet_${Date.now()}`,
      team: state.teams[0],
      title: body.title || 'Team Sync',
      meetingCode: Math.random().toString(16).slice(2, 10),
      host: state.currentUser || DEMO_USERS[0],
      status: 'live',
      notes: '',
    };
    state.meetings.unshift(m);
    return ok(config, { meeting: m }, 201);
  }
  if (/^\/meetings\/team\/[^/]+$/.test(rawUrl)) return ok(config, { meetings: state.meetings });
  if (/^\/meetings\/[^/]+\/token$/.test(rawUrl)) {
    return ok(config, { configured: false, message: 'Connect a live backend server for LiveKit cloud tokens.' });
  }
  if (/^\/meetings\/[^/]+$/.test(rawUrl) && method === 'GET') {
    const id = rawUrl.split('/')[2];
    const meeting = state.meetings.find((m) => m._id === id || m.meetingCode === id) || state.meetings[0];
    return ok(config, { meeting });
  }
  if (/^\/meetings\/[^/]+$/.test(rawUrl) && method === 'PUT') {
    const id = rawUrl.split('/')[2];
    state.meetings = state.meetings.map((m) => (m._id === id ? { ...m, ...body } : m));
    return ok(config, { meeting: state.meetings.find((m) => m._id === id) || state.meetings[0] });
  }
  if (/^\/files\/team\/[^/]+$/.test(rawUrl) && method === 'GET') return ok(config, { files: state.files });
  if (rawUrl === '/submissions' && method === 'POST') {
    const sub = {
      _id: `sub_${Date.now()}`,
      team: state.teams[0],
      event: state.events[0],
      title: 'Demo Submission',
      description: 'Submitted in static demo mode.',
      techStack: ['React', 'Node.js'],
      githubUrl: 'https://github.com/jagetheswaren/hacksync-ai',
      images: [],
      score: null,
    };
    state.submissions.unshift(sub);
    return ok(config, { submission: sub }, 201);
  }

  // Admin & Users
  if (rawUrl === '/users' && method === 'GET') return ok(config, { users: DEMO_USERS });
  if (/^\/users\/[^/]+$/.test(rawUrl) && method === 'PUT') {
    state.currentUser = { ...state.currentUser, ...body, skills: String(body.skills || '').split(',').map((s) => s.trim()).filter(Boolean) };
    localStorage.setItem('hacksync_demo_user', JSON.stringify(state.currentUser));
    return ok(config, { user: state.currentUser });
  }
  if (rawUrl === '/admin/stats') {
    return ok(config, {
      stats: { users: DEMO_USERS.length, teams: state.teams.length, submissions: state.submissions.length, aiRequests: 14 },
      recentLogs: [{ _id: 'l1', user: DEMO_USERS[0], feature: 'ideas', model: 'static-demo', createdAt: new Date().toISOString() }],
    });
  }

  // AI endpoints (clearly labeled static-demo)
  if (rawUrl.startsWith('/ai/')) {
    const meta = { live: false, fallback: true, model: 'static-demo', warning: 'Static GitHub Pages demo mode. Connect a live Express backend for real Gemini AI.' };
    if (rawUrl === '/ai/chat') return ok(config, { reply: `Demo reply for "${body.message}". Connect your Express backend for live Gemini responses.`, ...meta });
    if (rawUrl === '/ai/ideas') return ok(config, { ideas: [{ title: 'CampusPulse AI', summary: 'Live campus study room occupancy & AI planner.', stack: ['React', 'Express', 'MongoDB', 'Gemini'] }, { title: 'NoteSwap Mesh', summary: 'Peer-to-peer notes exchange with AI flashcards.', stack: ['Vite', 'Node.js', 'MongoDB'] }, { title: 'EcoRoute Campus', summary: 'Carpool & bike-share tracker for student events.', stack: ['React', 'Socket.IO', 'MongoDB'] }], ...meta });
    if (rawUrl === '/ai/plan-tasks') {
      const created = [{ _id: `tk_${Date.now()}`, title: 'Design MongoDB schemas & auth', description: 'Set up JWT & RBAC', priority: 'high', status: 'todo' }];
      state.tasks.unshift(...created);
      return ok(config, { tasks: created, savedToBoard: true, ...meta });
    }
    if (rawUrl === '/ai/match') return ok(config, { matches: [{ teamName: 'Team Alpha', fitScore: 94, reason: 'Needs React & UI/UX skills.' }], ...meta });
    if (rawUrl === '/ai/review') return ok(config, { review: { summary: 'Strong problem statement and architecture.', missingParts: ['Add demo video link'], suggestedScore: 88 }, ...meta });
    if (rawUrl === '/ai/analyzer') return ok(config, { analysis: { feasibilityScore: 86, complexity: 'Medium', risks: ['Scope creep'], recommendations: ['Ship core CRUD first'] }, ...meta });
    if (rawUrl === '/ai/document') return ok(config, { content: `# ${body.title || 'HackSync Project'}\n\n${body.description || ''}\n\nBuilt with HackSync AI.`, ...meta });
  }

  return ok(config, {});
}
