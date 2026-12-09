# HackSync AI — Phase 0 Repo Health & Baseline

- **Date:** 2026-12-09
- **Branch / Base Commit:** `phase-0-repo-health` (from `main` @ `db5549abb24d41b6c788a34ad0c1093edd978853`)
- **Node Engine Constraint Observed:** `vitest ^5.1.2` requires `^22.12.0 || ^24.0.0 || >=26.0.0`, `jsdom ^29.1.1` requires `^20.19.0 || ^22.13.0 || >=24.0.0`, and `mongodb-memory-server ^11.4.0` requires `>=20.19.0` — `.github/workflows/ci.yml` keeps `node-version: '22'` accordingly.

---

## 1. Context Verification Against Existing Source

- **Verified present in repo:**
  - Auth, role, upload (magic-byte check), rateLimit, error middleware; `User`, `Team`, `Task`, `Event`, `Submission`, `File`, `Message`, `Meeting`, `AiLog`, `AuditLog`, `EmailLog`, `Notification` models.
  - `backend/services/`: `aiService.js`, `emailService.js`, `monitoring.js` (Sentry), `notificationService.js`, `reminderService.js`.
  - `backend/utils/seed.js` already exits with code `1` when `NODE_ENV=production`.
  - `backend/utils/validation.js` already provides Zod schemas on several controllers (full route-by-route middleware & unknown-field strictness to be audited in Phase 1).
  - Bauhaus theme tokens (`#F4F4F0`, `#403E3F`, `#C9261F`, `#E0322D`) in `frontend/src/index.css`; GSAP `StaggeredMenu` and `React.lazy` routes (`TeamFiles`, `ProjectWorkspace`, `LiveMeeting`, `AiTools`, `JudgeDashboard`, `AdminDashboard`, `AdminUsers`, `AdminEvents`) in `frontend/src/App.jsx`.
  - `.github/workflows/ci.yml` and `.github/dependabot.yml` already exist.
- **Confirmed gaps addressed / remaining:**
  - 13 open Dependabot PRs (`#2`–`#14`), missing `.github/pull_request_template.md`, missing `test:coverage` script / npm cache in CI, missing log/coverage patterns in `.gitignore`, missing `docs/IMPROVEMENT_PLAN.md`, `12` frontend tests, no Playwright e2e suite, no `motion`/React Bits animations or skeleton loaders yet.

---

## 2. Open Pull Requests Triage (`#2`–`#14`) — Pending User Approval

> No PRs were merged or closed during Phase 0. Explicit per-PR approval is requested before taking action.

| # | Title | Files Changed | CI Check | Risk | Recommendation | Reason |
|---:|---|---|---|---:|---|---|
| 2 | `build(deps): bump actions/setup-node from 4 to 7` | `.github/workflows/ci.yml`, `.github/workflows/pages.yml` (`+2 -2`) | `SUCCESS` | Low | **Merge** *(after Phase 0 CI merge)* | Eliminates GitHub Actions Node 20 runtime deprecation warnings cleanly. |
| 3 | `build(deps): bump actions/checkout from 4 to 7` | `.github/workflows/ci.yml`, `.github/workflows/pages.yml` (`+2 -2`) | `SUCCESS` | Low | **Merge** *(after Phase 0 CI merge)* | Keeps runner checkout current and clears Node 20 runner warnings. |
| 4 | `build(deps): bump actions/deploy-pages from 4 to 5` | `.github/workflows/pages.yml` (`+1 -1`) | `SUCCESS` | Low | **Merge** | Safe official Pages action bump; CI green. |
| 5 | `build(deps): bump actions/upload-pages-artifact from 3 to 5` | `.github/workflows/pages.yml` (`+1 -1`) | `SUCCESS` | Low | **Merge** | Safe official Pages artifact action bump; CI green. |
| 6 | `build(deps): bump express-rate-limit from 7.5.1 to 8.7.5 in /backend` | `backend/package.json`, `backend/package-lock.json` (`+41 -5`) | `SUCCESS` | Medium | **Hold for Phase 1 / Merge after rate-limit test** | Major version bump (`7 -> 8`); verify custom `keyGenerator` & IPv6 handling with `trust proxy` during Phase 1 auth hardening. |
| 7 | `build(deps): bump lucide-react from 1.87.0 to 1.88.0 in /frontend` | `frontend/package.json`, `frontend/package-lock.json` (`+5 -5`) | `SUCCESS` | Low | **Merge** | Minor icon library release; Vitest and Vite build pass. |
| 8 | `build(deps): bump multer from 1.4.5-lts.2 to 2.5.0 in /backend` | `backend/package.json`, `backend/package-lock.json` (`+12 -130`) | `SUCCESS` | Medium | **Hold for Phase 1** | Major bump (`1.x -> 2.x`); re-verify memoryStorage limits, MIME/magic-byte errors, and upload tests in Phase 1. |
| 9 | `build(deps): bump mongoose from 8.24.12 to 9.13.2 in /backend` | `backend/package.json`, `backend/package-lock.json` (`+70 -158`) | `FAILURE` | High | **Close** | Fails CI (`MongooseServerSelectionError: Missing required sub-document 'driver' in the client metadata document` against `mongodb-memory-server`). Requires dedicated Mongoose 9 migration. |
| 10 | `build(deps-dev): bump jsdom from 29.1.1 to 31.0.1 in /frontend` | `frontend/package.json`, `frontend/package-lock.json` (`+120 -298`) | `SUCCESS` | Low-Medium | **Merge** *(or hold to Phase 3)* | Dev-only test environment bump; all 12 Vitest specs pass in CI. |
| 11 | `build(deps-dev): bump @vitejs/plugin-react from 4.7.0 to 6.3.1 in /frontend` | `frontend/package.json`, `frontend/package-lock.json` (`+29 -547`) | `FAILURE` | High | **Close** *(or Fix together with #14)* | Fails `npm ci` (`ERESOLVE` peer dependency conflict against `vite@^6.0.11`). Needs paired upgrade with `vite@8`. |
| 12 | `build(deps): bump bcryptjs from 2.4.3 to 3.0.3 in /backend` | `backend/package.json`, `backend/package-lock.json` (`+9 -6`) | `SUCCESS` | Medium | **Hold for Phase 1** | Major bump (`2.x -> 3.x`); verify CommonJS `require('bcryptjs')` and salt-round 11 hashing/compare in Phase 1 auth tests. |
| 13 | `build(deps): bump resend from 6.41.0 to 6.42.0 in /backend` | `backend/package.json`, `backend/package-lock.json` (`+5 -5`) | `SUCCESS` | Low | **Merge** | Minor SDK release; CI green. |
| 14 | `build(deps-dev): bump vite from 6.4.6 to 8.4.1 in /frontend` | `frontend/package.json`, `frontend/package-lock.json` (`+518 -765`) | `FAILURE` | High | **Close** *(or Fix together with #11)* | Fails `npm ci` (`ERESOLVE` peer dependency conflict against `@vitejs/plugin-react@^4.3.4`). |

---

## 3. Baseline Test, Coverage, Bundle & Security Measurements

### Backend (`cd backend && npx jest --runInBand --coverage`)
- **Result:** `8 passed, 8 total` suites | `50 passed, 50 total` tests | `98.577 s`
- **Overall Coverage:** `67.49%` Stmts | `50.09%` Branch | `68.58%` Funcs | `70.81%` Lines
- **Lowest Coverage Modules (targets for Phases 1–3):**
  - `services/aiService.js`: `33.33%` Lines
  - `config/db.js`: `25.00%` Lines
  - `controllers/chatController.js`: `44.68%` Lines
  - `services/monitoring.js`: `45.71%` Lines
  - `controllers/taskController.js`: `48.38%` Lines
  - `controllers/aiController.js`: `48.76%` Lines
  - `utils/fileValidation.js`: `50.00%` Lines

### Frontend (`cd frontend && npm test` & `npm run build`)
- **Vitest:** `2 passed (2)` files (`src/tests/routes-auth.test.jsx`: 3 tests, `src/tests/pages-workflows.test.jsx`: 9 tests) | `12 passed (12)` tests | `9.41 s`
- **Vite Production Build (`vite v6.4.6`, `2376 modules`, `9.62 s`):**
  - `dist/index.html`: `1.01 kB` (gzip `0.49 kB`)
  - `dist/assets/index-Dp4NAN6s.css`: `14.92 kB` (gzip `3.89 kB`)
  - `dist/assets/LiveMeeting-Dfah9CMz.css`: `19.96 kB` (gzip `4.38 kB`)
  - `dist/assets/index-kIGbQn4C.js`: `391.37 kB` (gzip `112.31 kB`)
  - `dist/assets/vendor-DkBqgwZr.js`: `113.22 kB` (gzip `40.57 kB`)
  - `dist/assets/livekit-C3C0rDYd.js`: `742.42 kB` (gzip `203.38 kB`) *(exceeds 500 kB chunk limit)*
  - `dist/assets/jszip-BVzXzbpx.js`: `97.26 kB` (gzip `30.16 kB`)
  - `dist/assets/gsap-DdEiTQuA.js`: `70.90 kB` (gzip `27.95 kB`)
  - Route chunks: `AiTools` `12.46 kB`, `AdminEvents` `10.02 kB`, `LiveMeeting` `9.72 kB`, `ProjectWorkspace` `7.65 kB`, `AdminUsers` `6.04 kB`, `JudgeDashboard` `5.01 kB`, `TeamFiles` `4.82 kB`, `DocumentViewer` `4.17 kB`, `AdminDashboard` `4.11 kB`

### Production Dependency Audit (`npm audit --omit=dev`)
- **Backend:** `found 0 vulnerabilities`
- **Frontend:** `found 0 vulnerabilities`

### Git History & `.gitignore` Secret Scan
- **`.gitignore`:** Covers `node_modules/`, `.env`, `.env.*` (`!.env.example`), `uploads/`, `dist/`, plus newly added `coverage/`, `logs/`, `*.log`, `playwright-report/`, `test-results/`.
- **History scan (`22` commits scanned across `git rev-list --all`):** `0` findings across Google API (`AIza...`), GitHub tokens (`ghp_/gho_/...`), AWS keys (`AKIA...`), private key blocks, Resend keys (`re_...`), MongoDB SRV credential URIs, Sentry DSNs, Cloudinary credential URLs, and LiveKit JWT patterns. `.env` / `backend/.env` / `frontend/.env` were never committed to Git history.
- **Note:** `gitleaks` CLI is not installed locally; CI secret-scanning step will be wired in Phase 1.

### Lighthouse Baseline
- **Status:** Not yet run (`lighthouse` package is not installed locally and `npx -y lighthouse` download exceeded 30s; authenticated Dashboard and Task Board routes also require full-stack login rather than static demo mode). Formal mobile & desktop Lighthouse audits for Home, Dashboard, and Task Board will be captured and saved to `docs/proof/lighthouse/` in Phase 5 (Chrome binary verified present at `C:\Program Files\Google\Chrome\Application\chrome.exe`).

---

## 4. Recommended Branch Protection Rules for `main`

Enable in **GitHub -> Settings -> Branches -> Add branch protection rule** (or Ruleset) for `main`:
1. **Require a pull request before merging** (`Required approvals: 0` for a solo maintainer so you do not lock yourself out, or enable admin bypass).
2. **Require status checks to pass before merging** + **Require branches to be up to date before merging** (`backend-and-frontend` from `.github/workflows/ci.yml`).
3. **Do not allow bypassing** / **Block force pushes** / **Restrict deletions**.
