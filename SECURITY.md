# Security Policy

## Supported Versions

| Version | Supported |
| --- | --- |
| `main` (v1.x) | Yes |

## Reporting a Vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report security issues privately via GitHub Security Advisories (**Security → Advisories → Report a vulnerability**) or email the maintainer directly with:
- A description of the vulnerability and affected endpoint/component
- Steps to reproduce or a minimal proof of concept
- Potential impact

We will acknowledge reports within 48 hours and provide a remediation timeline once verified.

## Security Architecture & Controls

- **Authentication:** `HttpOnly` JWT cookies signed with `JWT_SECRET`, `bcryptjs` password hashing (11 salt rounds), and `helmet` security headers.
- **Authorization:** Role-based access control (`participant`, `leader`, `judge`, `organizer`) and team-membership ownership checks on tasks, chat, files, workspace, and meetings.
- **Input & Upload Validation:** Zod schema validation, `express-mongo-sanitize`, and magic-byte + MIME + extension verification (`backend/utils/fileValidation.js`) before storing files.
- **Real-time & AI:** Socket.IO handshake JWT verification (`io.use`), per-socket whiteboard rate limiting, Gemini prompt-data separation, and per-user AI rate/daily quotas.
- **Secrets:** Never commit `.env` files or API keys. Keep `GEMINI_API_KEY`, `CLOUDINARY_API_SECRET`, `LIVEKIT_API_SECRET`, `RESEND_API_KEY`, `GITHUB_CLIENT_SECRET`, and `JWT_SECRET` strictly on the backend.
