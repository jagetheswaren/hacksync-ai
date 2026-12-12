# HackSync AI — AI-Powered MERN Hackathon Management Platform

[![Frontend Build](https://img.shields.io/badge/Frontend-React%2019%20%2B%20Vite-403E3F?style=flat-square)](./frontend)
[![Backend](https://img.shields.io/badge/Backend-Node.js%20%2B%20Express-403E3F?style=flat-square)](./backend)
[![Database](https://img.shields.io/badge/Database-MongoDB%20%2B%20Mongoose-403E3F?style=flat-square)](./backend/models)
[![AI](https://img.shields.io/badge/AI-Google%20Gemini-C9261F?style=flat-square)](./backend/services/aiService.js)
[![Media](https://img.shields.io/badge/Video%20%26%20Files-LiveKit%20%2B%20Cloudinary-C9261F?style=flat-square)](./backend/controllers/meetingController.js)
[![License: MIT](https://img.shields.io/badge/License-MIT-403E3F?style=flat-square)](./LICENSE)

**HackSync AI** is a full-stack MERN hackathon collaboration and management platform styled with a Bauhaus editorial design system (`#F4F4F0` paper surface, `#403E3F` structural ink, `#C9261F` / `#E0322D` accent, geometric tiles, split-curtain drawer navigation, and spinning circular typography rings).

> **Live GitHub Pages Showcase:** https://jagetheswaren.github.io/hacksync-ai/

> **Responsive UI preview:** The red circle mark, outlined page frame, and route transitions now carry across the app screens. Motion follows the device's reduced-motion setting.

![HackSync homepage with responsive frame, Bauhaus tile artwork, and red circle mark](./docs/assets/design-frame-desktop.png)

[View the mobile layout preview](./docs/assets/design-frame-mobile.png) · [Open the live showcase](https://jagetheswaren.github.io/hacksync-ai/)

> **Phase 3 verification:** [Test results, screenshots, and remaining blockers](./PHASE_3_VERIFICATION_REPORT.md).

---

## Architecture

```mermaid
flowchart LR
  U[Participant / Leader / Judge / Organizer] --> R[React 19 + Vite Frontend]
  R -->|HTTPS + HttpOnly JWT Cookie| E[Express API + Socket.IO]
  R <-->|WebRTC Media & Screen Share| LK[LiveKit Cloud]
  E --> M[(MongoDB + Mongoose)]
  E --> G[Google Gemini API]
  E --> C[Cloudinary Storage]
  E --> GH[GitHub REST API]
  E --> RS[Resend Email Service]
```

---

## User Roles & Capabilities

| Role | Capabilities |
|---|---|
| **Participant** | Register/login, circular-ring profile & avatar upload, browse events, request to join teams, real-time team chat, shared files, live meetings, and Gemini AI tools |
| **Team Leader** | Automatically promoted when creating a team; accept/reject join requests, delete Kanban tasks, run AI Task Planner directly onto MongoDB, present PDF/PPTX slides in live meetings, and submit projects before deadline |
| **Judge** | Evaluate submitted projects across Innovation, Technical, Design, and Impact criteria with written feedback |
| **Organizer (Admin)** | Full admin analytics dashboard, AI usage logs, user/team management, event CRUD, and submission scoring/leaderboard |

---

## Key Features

### 1. Authentication & Security
- Password hashing with `bcryptjs` (`11` salt rounds); passwords are never returned in API responses.
- JWT stored in `HttpOnly`, `SameSite` cookies (`POST /api/auth/register` always assigns `participant` role—never trusted from client input).
- `helmet`, origin-restricted `cors` (`credentials: true`), `express-mongo-sanitize`, `express-rate-limit` on auth and AI endpoints, and central production-safe error handler.
- Team membership ownership checks on tasks, chat, files, workspace, and meetings (`403` for non-members).
- Socket.IO handshake JWT cookie verification (`io.use`) and server-enforced room/presenter permissions.

### 2. Team Collaboration & Project Workspace
- **Kanban Task Board (`/teams/:id/board`):** To Do, In Progress, and Done columns, progress bar, priority/assignee filters, interactive task detail & checklist panel, and one-click **AI Plan Tasks**.
- **Real-Time Team Chat (`/teams/:id/chat`):** Multi-channel (`#general`, `#backend`, `#frontend`, `#design`) Socket.IO + MongoDB messaging with live online indicators and pinned links.
- **Project Workspace (`/teams/:id/workspace`):** Project health readiness meter, linked GitHub repo & documentation editor, and a Socket.IO-synchronized HTML5 collaborative whiteboard.

### 3. Cloud File Management & LiveKit Video Meetings
- **Cloudinary & Magic-Byte Validation (`/teams/:id/files`):** Separate validated pipelines for images (`PNG`, `JPG`, `JPEG`, `WEBP` up to 5 MB), PDFs (up to 15 MB), and presentations (`PPT`, `PPTX` up to 25 MB). Validates MIME type, extension, and file magic bytes before uploading to Cloudinary (or gitignored local disk if Cloudinary keys are omitted).
- **LiveKit Video & Synchronized Presentations (`/meetings/:meetingId`):** Server-side LiveKit access token generation (`livekit-server-sdk`), `@livekit/components-react` video/audio/screen sharing, collaborative notes, meeting chat, and real-time presenter-controlled PDF/PPTX slide synchronization (`JSZip` client-side `.pptx` parser) with state restoration on page refresh.

### 4. Google Gemini AI Studio (`/ai`)
Powered via `@google/genai` (`v1beta` with automatic model failover and deterministic fallback when offline/unconfigured), logged in MongoDB `AiLog`:
- **AI Copilot (`POST /api/ai/chat`)** — Context-aware hackathon assistant using active DB events.
- **AI Idea Generator (`POST /api/ai/ideas`)** — 3 structured project ideas from theme, skills, and time limit.
- **AI Task Planner (`POST /api/ai/plan-tasks`)** — Generates actionable tasks and saves them directly to the team's Kanban board.
- **AI Teammate Matcher (`POST /api/ai/match`)** — Matches user skills against open teams.
- **AI Submission Reviewer (`POST /api/ai/review`)** — Pre-submission quality check, missing items, and suggested score.
- **AI Idea Analyzer (`POST /api/ai/analyzer`)** — Feasibility score, complexity, risks, and recommendations.
- **AI Document Generator (`POST /api/ai/document`)** — Generates `README.md` or 3-minute pitch scripts.

---

## API Reference

| Module | Endpoints |
|---|---|
| **Health** | `GET /api/health` |
| **Auth** | `POST /api/auth/register`, `login`, `logout`, `GET /api/auth/me`, `POST /api/auth/verify-email/:token`, `resend-verification`, `forgot`, `reset/:token`, `PUT /api/auth/password`, `preferences` |
| **Users** | `GET /api/users` *(organizer)*, `POST /api/users/avatar`, `GET/PUT/DELETE /api/users/:id` |
| **Teams** | `GET /api/teams` *(?mine=true auth)*, `POST /api/teams`, `GET/PUT/DELETE /api/teams/:id`, `POST /api/teams/:id/leave`, `transfer`, `join`, `DELETE /api/teams/:id/members/:userId`, `PUT /api/teams/:id/requests/:userId`, `workspace` |
| **Tasks** | `GET /api/tasks?team=ID`, `POST/PUT/DELETE /api/tasks/:id`, `POST /api/tasks/:id/comments` |
| **Events** | `GET /api/events`, `POST /api/events/remind`, `GET/PUT/DELETE /api/events/:id`, `PUT /api/events/:id/judges`, `publish-results`, `POST /api/events/:id/register` |
| **Submissions** | `GET /api/submissions`, `GET/PUT /api/submissions/:id`, `POST /api/submissions`, `PUT /api/submissions/:id/score` *(assigned judge/organizer)* |
| **Files** | `POST /api/files/upload`, `GET/POST /api/files/team/:teamId`, `GET /api/files/:id/download`, `DELETE /api/files/:id` |
| **Chat** | `GET /api/chat/:teamId`, `POST /api/chat/:teamId` |
| **Meetings** | `POST /api/meetings`, `GET /api/meetings/team/:teamId`, `POST /api/meetings/:id/token`, `PUT /api/meetings/:id/end`, `GET/PUT /api/meetings/:id` |
| **AI** | `GET /api/ai/usage`, `POST /api/ai/chat`, `/ideas`, `/plan-tasks`, `/match`, `/review`, `/code-review`, `/analyzer`, `/document` |
| **GitHub / Admin / Notifications** | `GET /api/github/status`, `oauth/start`, `oauth/callback`, `DELETE /api/github/disconnect`, `GET /api/github/repos`, `GET /api/admin/stats`, `teams`, `audit-logs`, `PUT /api/admin/users/:id/role`, `suspend`, `GET/PUT/DELETE /api/notifications` |

Full OpenAPI specification: [`docs/openapi.yaml`](./docs/openapi.yaml). Deployment guide: [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).

---

## Local Setup

### Prerequisites
- Node.js 22+ and npm
- MongoDB (local Community Server or MongoDB Atlas URI)

### 1. Backend
```bash
cd backend
cp .env.example .env
npm install
npm run seed
npm run dev
```

Configure `backend/.env` with your own credentials (never commit `.env`):
- `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`
- `GEMINI_API_KEY`, `AI_DAILY_QUOTA` (Google AI Studio)
- `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
- `GITHUB_TOKEN`, `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_CALLBACK_URL` *(optional)*
- `RESEND_API_KEY`, `RESEND_FROM` *(for verification, password reset & notifications)*
- `SENTRY_DSN` *(optional backend error monitoring)*

### 3-Minute Demo Script
1. **Auth & Profile:** Register or log in -> check email verification status & change password in Profile.
2. **Teams & Notifications:** Create/edit a team -> receive join request in real-time Notification Bell -> accept member.
3. **Collaboration & GitHub:** Plan Kanban tasks via Gemini AI -> draw on persistent whiteboard -> inspect linked GitHub repo stats & commits.
4. **LiveKit & Submission:** Start a live meeting with slide sync -> submit project before deadline -> score as assigned judge -> view live Showcase leaderboard.

### 2. Frontend
```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open `http://localhost:5173`.

### Demo Accounts (created by `npm run seed`, password: `password123`)
| Role | Email |
|---|---|
| **Organizer** | `organizer@hacksync.ai` |
| **Judge** | `judge@hacksync.ai` |
| **Team Leader** | `leader@hacksync.ai` |
| **Participant** | `student@hacksync.ai` |

---

## Project Structure

```text
├── backend/
│   ├── config/        # db.js, cloudinary.js
│   ├── controllers/   # auth, user, team, task, event, submission, file, chat, meeting, ai, admin
│   ├── middleware/    # auth.js, role.js, upload.js, rateLimit.js, error.js
│   ├── models/        # User, Team, Task, Event, Submission, File, Message, Meeting, AiLog, Notification
│   ├── routes/        # Express routers
│   ├── services/      # aiService.js (Gemini), emailService.js (Resend)
│   ├── utils/         # fileValidation.js (magic-byte checks), seed.js
│   └── server.js      # Express + Socket.IO entrypoint
├── frontend/
│   └── src/
│       ├── api/       # Axios client (withCredentials: true)
│       ├── components/# BauhausMenu, BauhausTiles, DocumentViewer, Layout
│       ├── context/   # AuthContext, ThemeContext
│       ├── pages/     # Home, Login, Register, Dashboard, Teams, TaskBoard, TeamChat, TeamFiles, Meetings, LiveMeeting, AiTools, Admin*, Judge*, Showcase, Forgot/Reset/Verify
│       └── routes/    # ProtectedRoute, RoleRoute
└── docs/              # OpenAPI spec (openapi.yaml), DEPLOYMENT.md & GitHub Pages UI showcase
```

---

## Testing Commands

```bash
# Backend integration & security tests (9 suites, 63 tests, isolated mongodb-memory-server)
cd backend && npm ci && npm test

# Frontend unit & workflow component tests (Vitest + Testing Library, 30 tests)
cd frontend && npm ci && npm test

# Production bundle & GitHub Pages build verification
cd frontend && npm run build
```

---

## Production Deployment, Security Notes & Known Limitations

- **GitHub Pages vs. Full-Stack Production Hosting:** GitHub Pages (`https://jagetheswaren.github.io/hacksync-ai/`) serves the static frontend bundle. Its build is configured to call the deployed API and Socket.IO service; persistent data and authenticated workflows depend on those services and MongoDB being available. For self-hosting, deploy [`backend/`](./backend) (`render.yaml`) and [`frontend/`](./frontend) (`frontend/vercel.json`) with MongoDB Atlas as described in [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).
- **Security Controls:** HttpOnly JWT cookies (`SameSite=lax` locally, `SameSite=none; Secure` in production), `trust proxy` enabled for reverse proxies, Origin/Referer CSRF check in production, per-user AI quota, magic-byte upload validation, AES-256-GCM encrypted GitHub tokens, SHA-256 single-use expiring email/reset tokens, and Socket.IO room/presenter verification.
- **Third-Party Key Dependencies:** Email delivery (**Resend**), GitHub account linking/authenticated repo stats (**GitHub OAuth / Token**), and **Sentry** error reporting require their respective environment variables; without them, affected endpoints fail safely or log skipped/unconfigured status. LiveKit is configured for SFU meetings; two-device media and permission handling require multi-device browser verification.
