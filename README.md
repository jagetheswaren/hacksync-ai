# HackSync AI

AI-Powered MERN Stack Hackathon Management Platform featuring a Bauhaus design system derived from `HackSync AI Frontend Design.html`, JWT HttpOnly cookie authentication, Role-Based Access Control (Participant, Team Leader, Judge, Organizer), real-time Team Chat & Collaborative Whiteboard, Live Meeting Room, Cloud Image Uploads, and Google Gemini AI tools.

## Architecture

- **Frontend (`frontend/`):** React 19, Vite, React Router, Context API (`AuthContext`, `ThemeContext`), Axios (`withCredentials: true`), Socket.io Client.
- **Backend (`backend/`):** Node.js, Express, MongoDB + Mongoose, JWT + bcrypt, Helmet, CORS, Rate Limiting, `express-mongo-sanitize`, Multer + Cloudinary, Socket.io, Google Gemini API (`services/aiService.js`).

## Quick Start

### 1. Backend
```bash
cd backend
cp .env.example .env   # Configure MONGO_URI, JWT_SECRET, GEMINI_API_KEY, CLOUDINARY_*
npm install
npm run seed           # Seeds demo organizer, judge, leader, student, events, team & tasks
npm run dev            # Runs on http://localhost:5000
```

### 2. Frontend
```bash
cd frontend
npm install
npm run dev            # Runs on http://localhost:5173 (proxies /api and /socket.io to :5000)
```

## Demo Accounts (after `npm run seed`, password: `password123`)
- **Organizer:** `organizer@hacksync.ai`
- **Judge:** `judge@hacksync.ai`
- **Team Leader:** `leader@hacksync.ai`
- **Participant:** `student@hacksync.ai`
