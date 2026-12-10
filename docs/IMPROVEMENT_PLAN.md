# HackSync AI: Full Detail Work Task Prompt (8/10 to 10/10)

## ROLE

You are a senior MERN engineer and reviewer. Your job is to take the repository `jagetheswaren/hacksync-ai` from an 8/10 student project to a provable 10/10: secure, tested, deployed, animated, accessible, documented and released.

## CONTEXT (verify each item in the code before relying on it)
- **Stack:** React 19 + Vite frontend, Node/Express backend, MongoDB + Mongoose, Socket.IO, Google Gemini (`@google/genai`), Cloudinary, LiveKit (`livekit-server-sdk`, `@livekit/components-react`), Resend (email), optional GitHub OAuth and Sentry.
- **Roles:** `participant`, team leader, `judge`, `organizer` (admin).
- **Backend layout:** `config/`, `controllers/`, `middleware/` (`auth`, `role`, `upload`, `rateLimit`, `error`), `models/`, `routes/`, `services/` (`aiService`, `emailService`), `utils/` (`fileValidation`, `seed`), `server.js`.
- **Frontend layout:** `src/api` (Axios, `withCredentials`), `components`, `context` (`AuthContext`, `ThemeContext`), `pages`, `routes` (`ProtectedRoute`, `RoleRoute`).
- **Design system (Bauhaus):** paper `#F4F4F0`, ink `#403E3F`, accents `#C9261F` / `#E0322D`, geometric tiles, split-curtain menu, circular typography rings.
- **Existing docs:** `docs/openapi.yaml`, `docs/DEPLOYMENT.md`, `render.yaml`, `frontend/vercel.json`.
- **Known gaps:** 13 open pull requests, only 12 frontend tests, no end-to-end tests, live GitHub Pages site uses a demo adapter, LiveKit two-device test pending, no animation or loading UX yet, schema validation not confirmed on all routes.

## OPERATING RULES (apply to every phase)
1. Work on **ONE phase at a time**, on its own branch: `phase-N-short-name`.
2. Before changing anything, inspect the existing code and say what you found.
3. Make the smallest clean change. Do not rewrite working code. Keep style consistent.
4. After every task run: `cd backend && npm test`, `cd frontend && npm test`, `cd frontend && npm run build`. Do not continue while anything is red.
5. Commit often with Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `chore:`, `refactor:`, `perf:`). One logical change per commit.
6. Never commit secrets, `.env`, API keys, tokens or real user data. `.env.example` files list every variable with empty or fake values.
7. Never merge a pull request, force-push, delete data or change production settings without asking me first.
8. If something is unclear or risky, stop and ask one short question.
9. End each phase with this report, then STOP and wait for me to say `"next"`:
   - **Done:** what changed (files, commits)
   - **Proof:** commands run and results, screenshots or reports saved to `docs/proof/`
   - **Risks and open questions**
   - **Next phase preview**

## DEFINITION OF 10/10 (final targets)

| Area | Target |
|---|---|
| Repo | 0 stale PRs, CI green badge, CHANGELOG, tag `v1.0.0` |
| Security | Validation on every route, `npm audit` has no high/critical, `SECURITY.md` checklist ticked |
| Testing | Backend coverage at least 70 percent, frontend tests for key flows, Playwright e2e passing in CI |
| Deploy | Live full-stack URL (Render + Vercel + Atlas), `/api/health` monitored |
| UX | Animations and loading states on every page, no layout shift, reduced-motion respected |
| Quality | Lighthouse at least 90 (Performance, Accessibility, Best Practices) on Home, Dashboard, Task Board |
| Docs | README with screenshots/GIF, architecture image, demo video, security notes, limitations |

---

## PHASE 0: Repo health and baseline

**Goal:** a clean, measurable starting point.

### Tasks
1. List all open PRs (`gh pr list` or the GitHub page). For each, fill a table: `# | title | files changed | risk | recommendation (merge / fix / close) | reason`. Do NOT merge anything. Ask me for approval per PR.
2. Run backend tests, frontend tests and the production build. Record failures.
3. Record a baseline in `docs/proof/baseline.md`: test counts, backend coverage (`npm test -- --coverage` or add the script), frontend bundle size (`npm run build` output), and a Lighthouse run on the main pages.
4. Check `.gitignore` covers `.env`, `uploads`, `node_modules`, build output, logs.
5. Scan git history for leaked secrets with `gitleaks detect` (or similar). Report findings. If any real secret exists, tell me to rotate it before anything else.
6. Add `.github/workflows/ci.yml`: on pull request and push to `main`, run Node 20, `npm ci`, backend tests with coverage, frontend tests, frontend build. Cache npm. Use `mongodb-memory-server` so no database service is needed.
7. Add a PR template (`.github/pull_request_template.md`) with a checklist: tests added, no secrets, docs updated, screenshots for UI changes.
8. Recommend branch protection for `main` (require CI, require review). I will turn it on.

**Acceptance:** CI runs and is green on `main`; baseline file exists; PR table delivered.

---

## PHASE 1: Security and validation

**Goal:** every endpoint is authenticated, authorized and validated.

### Tasks
1. Route audit. Build `docs/proof/route-audit.md` listing every route with columns: method, path, auth required, allowed roles, ownership/membership check, validation, rate limit, tests. Mark gaps, then fix them.
2. Zod validation. Create `backend/validators/` with one schema file per module (auth, users, teams, tasks, events, submissions, files, chat, meetings, ai, admin, notifications). Add a `validate({ body, params, query })` middleware and apply it to every route. Reject unknown fields. Return 400 with a clear list of field errors.
3. Auth hardening. Confirm: bcrypt cost 11, role never taken from client, cookie flags (`HttpOnly`, `Secure` in production, `SameSite`), JWT expiry, and that logout clears the cookie. Add login rate limiting per IP and per email, and a generic `"Invalid email or password"` message for all login failures.
4. Authorization tests list. Non-member cannot read or write tasks, chat, files, workspace or meetings of another team. Participant cannot call organizer routes. Judge can score only assigned submissions. Team leader only actions (delete tasks, accept requests) are blocked for members.
5. CSRF and CORS. Verify the `Origin`/`Referer` check in production, that CORS allows only `CLIENT_URL`, and that credentials work only for that origin.
6. Helmet. Configure a content security policy that allows what the app needs (LiveKit, Cloudinary, Google Fonts if used) and nothing more.
7. Uploads. Re-test the magic-byte validation with fake extensions, wrong MIME types, oversized files and empty files. Confirm limits: images 5 MB, PDF 15 MB, PPT/PPTX 25 MB. Make sure file download checks team membership.
8. Seed safety. The seed script must exit with an error when `NODE_ENV=production`. Demo accounts must never exist in production.
9. AI endpoints. Add a prompt-injection guard: put user text in a clearly delimited block, tell the model to treat it as data, cap input length, and strip control characters. Never send secrets or other users' data to the model. Render AI output as plain text or sanitized markdown (no raw HTML).
10. Socket.IO. Test that unauthenticated sockets are refused, that users can join only their own team rooms, and that only the presenter can change slide state.
11. Dependencies. Run `npm audit` in both folders. Fix high and critical issues. Enable Dependabot in `.github/dependabot.yml`.
12. Secrets. Add `gitleaks` (or GitHub secret scanning) to CI.
13. Write `SECURITY.md` with the threat checklist, how to report a vulnerability, and the list of controls with the file that implements each.

**Acceptance:** route audit has no gaps; every route validated; security tests pass; audit clean; `SECURITY.md` complete.

---

## PHASE 2: Backend quality

**Goal:** predictable, observable and maintainable API.

### Tasks
1. Move business logic out of fat controllers into `services/` where it makes the code easier to test. Keep changes small and covered by tests.
2. One central error format: `{ success:false, message, code, details? }`. Make sure no stack traces reach the client in production.
3. Add pagination (`page`, `limit`, max limit) to list endpoints (users, teams, tasks, events, submissions, notifications, audit logs, messages).
4. Review MongoDB indexes: add indexes for common filters (team, user, event, status, createdAt). Show before and after with `explain()` for two queries.
5. Add structured logging (`pino` or `winston`) with a request ID per request and no sensitive data in logs.
6. `GET /api/health` returns status, uptime and database connectivity.
7. Keep `docs/openapi.yaml` in sync with the real routes. Add a script or test that fails if a route is missing from the spec.
8. Graceful shutdown (close server, Socket.IO and database connection).

**Acceptance:** pagination everywhere, indexes documented, health check works, OpenAPI matches routes.

---

## PHASE 3: Testing

**Goal:** confidence and a visible green badge.

### Tasks
1. Backend (`Jest + Supertest + mongodb-memory-server`). Raise coverage to at least 70 percent lines. Required cases: register, login, wrong password, logout, email verification, password reset (single-use, expiry), RBAC 403s, team join request flow, task CRUD and comments, file validation failures, AI quota exceeded, submission scoring by assigned judge only, admin routes.
2. Frontend (`Vitest + Testing Library`). Add tests for: login form errors, `ProtectedRoute` and `RoleRoute` redirects, team create and join, Kanban task move, chat message send, notification bell, AI tools form states.
3. End-to-end (`Playwright`). Add `e2e/` with specs: register and log in; create a team; add and move a task; send a chat message; upload a valid and an invalid file; organizer sees admin dashboard; participant cannot. Use the seeded demo accounts against a test database. Run in CI on pull requests.
4. Print the coverage summary in CI and add badges to the README.
5. Remove flaky tests; no sleeps, use proper waits.

**Acceptance:** coverage at least 70 percent, e2e green in CI, badges visible.

---

## PHASE 4: Animation and loading UX (React Bits, Bauhaus style)

**Goal:** the app feels alive and never shows a blank screen.

### Setup
- Install the animation dependency: `cd frontend && npm i motion` (and any other dependency a chosen component requires, per its page on reactbits.dev).
- Copy the JS + CSS version of each React Bits component into `frontend/src/components/reactbits/`. Check the component page for exact props.

### Tasks
1. Motion rules in `frontend/src/utils/motion.js`: durations 150 to 400 ms, one easing curve, shared variants. A `useReducedMotion` check: if the user prefers reduced motion, disable or simplify every animation.
2. Profile page: add `CircularText` (user name or `"HACKSYNC AI"` ring) with different Bauhaus shapes in the centre (circle, square, triangle) built with SVG in the paper/ink/red palette. Spin slowly, pause on hover if supported.
3. Home: animated headline (for example `SplitText` or similar), geometric tiles that fade and slide in once on scroll.
4. Dashboard: `CountUp` for stat numbers; staggered card entry.
5. Lists: animated entry for teams, tasks, notifications and chat messages (`AnimatedContent` or `FadeContent` style, stagger under 60 ms per item).
6. Page transitions: a short fade/slide between routes, no content jump.
7. Skeleton loaders (Bauhaus-style blocks in light grey): teams list, Kanban columns, task cards, dashboard stats, chat history, file list, AI results.
8. Request feedback: spinner and disabled state on every submit button, inline success and error messages, optimistic updates for task moves with rollback on failure.
9. Branded loader: a full-page geometric loader shown during first auth check.
10. Empty states with a simple geometric illustration and one clear action.
11. Error boundary with a friendly screen and a retry button.
12. No layout shift: reserve space for images and skeletons; check CLS in Lighthouse.

**Acceptance:** every page has a loading state, an empty state and an error state; reduced motion works; a 30-second screen recording saved in `docs/proof/`.

---

## PHASE 5: Accessibility, responsive and performance

**Goal:** Lighthouse at least 90 on key pages.

### Tasks
1. Check 360, 768 and 1280 px on every page. Fix overflow, tiny tap targets (minimum 44 px), and tables that need horizontal scroll containers.
2. Keyboard: visible focus rings, logical tab order, Esc closes drawers and modals, focus is trapped in modals, skip-to-content link.
3. Forms: every input has a label, errors are linked with `aria-describedby`, success and error messages use `aria-live`.
4. Images: meaningful `alt`, decorative shapes `aria-hidden`.
5. Contrast: at least 4.5:1 for text. Check the red accent on paper and on ink.
6. Performance: `React.lazy` + `Suspense` for `LiveMeeting`, document viewer (`JSZip`), AI tools and admin pages; compress images; avoid unnecessary re-renders; debounce search; paginate long lists. Report bundle size before and after (compare with the Phase 0 baseline).
7. Run Lighthouse (mobile and desktop) on Home, Dashboard, Task Board and save reports to `docs/proof/lighthouse/`.

**Acceptance:** Performance, Accessibility and Best Practices all at least 90 on the three pages; axe has no serious or critical issues.

---

## PHASE 6: AI features hardening

**Goal:** reliable, honest and safe Gemini tools.

### Tasks
1. Show remaining daily AI quota in the UI and a clear message when it is used up.
2. When the deterministic offline fallback is used, label the result `"Offline suggestion"` so users are not misled.
3. Validate and cap all AI inputs (length, language, allowed fields) with Zod.
4. Validate the model output shape (JSON schema) before saving anything to the database. For Plan Tasks, preview the generated tasks and let the leader confirm before writing to the board.
5. Handle timeouts, rate limits and model failover with clear user messages and retries with backoff. Log each call in `AiLog` without storing sensitive text.
6. Add tests for each AI endpoint using a mocked Gemini client.

**Acceptance:** all seven AI tools covered by tests; quota visible; fallback labelled.

---

## PHASE 7: Real integration verification

**Goal:** every integration works with real keys, not just in code.

### Checklist (record each result in `docs/proof/integrations.md` with a screenshot)
- Cloudinary: upload image, PDF, PPTX; open and delete; check the stored URL.
- Resend: verification email, password reset, join-request notification email; confirm a verified sender domain or the allowed test setup.
- GitHub OAuth: connect, list repos, disconnect; tokens stored encrypted.
- Sentry: trigger a test backend error and confirm it appears (no secrets in events).
- LiveKit: two different devices join the same meeting; test webcam, microphone, screen share, presenter slide sync, refresh restore, and ending the meeting.
- Socket.IO: chat, notifications, whiteboard sync across two browsers.

**Acceptance:** every item passes or has a documented limitation.

---

## PHASE 8: Deploy

**Goal:** a working live URL anyone can open.

### Tasks
1. MongoDB Atlas: create a cluster and database user, restrict network access appropriately, copy the connection string into the host's secret settings.
2. Backend on Render using `render.yaml`: set environment variables (`MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, `GEMINI_API_KEY`, `AI_DAILY_QUOTA`, `CLOUDINARY_*`, `LIVEKIT_*`, `RESEND_*`, `GITHUB_*`, `SENTRY_DSN`, `NODE_ENV=production`). Set the health check path to `/api/health`.
3. Frontend on Vercel using `frontend/vercel.json`: set `VITE_API_URL` (and any socket URL) to the backend URL.
4. Cookies across domains: `SameSite=None; Secure`, CORS origin equals the exact Vercel URL, trust proxy on. Test login, logout and refresh.
5. Create a small, clearly labelled demo dataset for the live site (not the seed accounts with a known password in production; use a separate demo organizer with a strong password shared only in the demo video).
6. Add an uptime check (UptimeRobot or similar) on `/api/health`. Note that free tiers may cold start and mention this in the README.
7. Update `docs/DEPLOYMENT.md` with the exact steps that worked.

**Acceptance:** live URL works end to end, including chat, file upload, AI and a LiveKit meeting.

---

## PHASE 9: Docs, demo and release

**Goal:** anyone can understand, run and trust the project in 5 minutes.

### Tasks
1. README: one-line pitch, live URL, screenshots and a short GIF, feature list by role, architecture diagram (image), tech stack, setup (backend first, then frontend, in the correct order), env variable table, test commands, deploy links, security summary, known limitations.
2. Record a 3-minute demo video following the existing demo script and link it.
3. Write `CONTRIBUTING.md` and a short `docs/ARCHITECTURE.md` (request flow, auth flow, socket flow, AI flow).
4. Create `CHANGELOG.md` and tag `v1.0.0`; publish a GitHub Release with notes.
5. Add GitHub topics, a repository description and a social preview image.
6. Final scorecard in `docs/proof/scorecard.md`: every area from the table above with its score and a link to the proof.

**Acceptance:** release `v1.0.0` published; scorecard complete.

---

## FINAL CHECK BEFORE CLAIMING 10/10
- [ ] CI green on `main`, badges in README
- [ ] 0 stale PRs
- [ ] Every route validated, authorized and tested
- [ ] Coverage at least 70 percent, e2e passing
- [ ] Lighthouse at least 90 on key pages
- [ ] Live URL works, health check monitored
- [ ] No secrets in code or git history
- [ ] README, demo video, `SECURITY.md`, `CHANGELOG` and release done
