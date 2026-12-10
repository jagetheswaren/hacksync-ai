# Contributing to HackSync AI

Thank you for contributing to HackSync AI!

## Development Setup

1. **Prerequisites:** Node.js `>=22.0.0`, npm `>=10`, and MongoDB (local or Atlas; tests use `mongodb-memory-server`).
2. **Install dependencies:**
   ```bash
   cd backend && npm ci
   cd ../frontend && npm ci
   ```
3. **Environment variables:** Copy `backend/.env.example` to `backend/.env` and `frontend/.env.example` to `frontend/.env`. Never commit `.env` files.
4. **Seed local database (development only):**
   ```bash
   cd backend && npm run seed
   ```
5. **Run locally:**
   ```bash
   # Terminal 1
   cd backend && npm run dev
   # Terminal 2
   cd frontend && npm run dev
   ```

## Workflow & Conventions

- Branch from `main` using descriptive names (e.g., `feat/turnstile-auth`, `fix/cookie-domain`).
- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`, `perf:`.
- Do not break the Bauhaus design system (`#F4F4F0` paper, `#403E3F` ink, `#C9261F` / `#E0322D` accents).

## Required Checks Before Opening a PR

```bash
cd backend && npm test
cd frontend && npm test
cd frontend && npm run build
```
