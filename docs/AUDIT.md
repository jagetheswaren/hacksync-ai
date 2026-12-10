# HackSync AI — Phase 0 Full Security, Reliability & Launch Audit

**Audit Date:** 2026-12-10  
**Repository:** `https://github.com/jagetheswaren/hacksync-ai.git` (`main` @ `db5549a`)  
**Scope:** Read-only full audit of `backend/`, `frontend/`, `docs/`, `.github/`, `render.yaml`, `frontend/vercel.json`, `npm audit`, backend & frontend test suites, Vite production build, git history secret scan, open PRs, and local headless Playwright + Lighthouse browser audit (`docs/audit-browser/`). **No application code was modified.**

---

## Executive Summary

| Check | Result |
|---|---|
| **Backend Tests (`npm test`)** | **8 suites, 50/50 passed** |
| **Frontend Tests (`npm test`)** | **2 files, 12/12 passed** |
| **Frontend Build (`npm run build`)** | **Passed** (`livekit` chunk: `742.42 kB` / `203.38 kB` gzip; `index` chunk: `391.37 kB` / `112.31 kB` gzip) |
| **Backend `npm audit --omit=dev`** | **2 Critical** (`mongodb` driver via `mongoose` — `GHSA-qmhq-mh7j-xr7c`, `GHSA-77w5-j825-v4qm`) |
| **Frontend `npm audit --omit=dev`** | **0 vulnerabilities** |
| **Git History Secret Scan** | No `.env`, `AIza`, `re_`, or `mongodb+srv://` patterns found in git history (`gitleaks` CLI not installed locally — run `gitleaks detect --source . --log-opts="--all"` before launch) |
| **Open PRs (`gh pr list --state open`)** | **11 open PRs** (`#2`, `#3`, `#4`, `#5`, `#6`, `#7`, `#8`, `#10`, `#12`, `#13`, `#15`) |
| **Playwright Route Audit** | All tested routes at `360px` & `1366px` had **0 horizontal overflow**; all 8 participant RBAC/IDOR checks returned **403**; public pages log `401` on `/api/auth/me` |
| **Lighthouse Mobile (Local Dev)** | Home: P 57 / A 100 / BP 96 / SEO 82; Login: P 56 / A 100 / BP 96 / SEO 82; Showcase: P 52 / A 100 / BP 96 / SEO 82 |

---

## 1. Open Pull Requests Triage (`gh pr list --state open`)

| # | Title | Author | Mergeable | Recommendation | Rationale |
|---:|---|---|---|---|---|
| **15** | `chore(phase-0): repo health, CI coverage/cache, Node >=22 engines, and baseline` | `jagetheswaren` | `MERGEABLE` | **Merge first** | Adds `phase-0` repo health, CI cache/coverage, Node `>=22` engines, and PR baseline. |
| **2** | `build(deps): bump actions/setup-node from 4 to 7` | `app/dependabot` | `MERGEABLE` | **Merge** (after #15) | Updates GitHub Actions runner action; clears Node 20 deprecation warnings. |
| **3** | `build(deps): bump actions/checkout from 4 to 7` | `app/dependabot` | `MERGEABLE` | **Merge** (after #15) | Keeps workflow checkout action current. |
| **4** | `build(deps): bump actions/deploy-pages from 4 to 5` | `app/dependabot` | `MERGEABLE` | **Merge** | Safe official GitHub Pages action bump. |
| **5** | `build(deps): bump actions/upload-pages-artifact from 3 to 5` | `app/dependabot` | `MERGEABLE` | **Merge** | Safe official Pages artifact action bump. |
| **7** | `build(deps): bump lucide-react from 1.87.0 to 1.88.0 in /frontend` | `app/dependabot` | `MERGEABLE` | **Merge** | Minor icon library update; Vitest and build pass. |
| **12** | `build(deps): bump bcryptjs from 2.4.3 to 3.0.3 in /backend` | `app/dependabot` | `MERGEABLE` | **Merge with test** | Major bump (`2.x -> 3.x`); verify `User.comparePassword` and `t1`/`t5` auth tests pass. |
| **13** | `build(deps): bump resend from 6.41.0 to 6.42.0 in /backend` | `app/dependabot` | `MERGEABLE` | **Merge** | Minor Resend SDK update. |
| **6** | `build(deps): bump express-rate-limit from 7.5.1 to 8.7.5 in /backend` | `app/dependabot` | `MERGEABLE` | **Rework / Test in Phase 2** | Major bump (`7 -> 8`); verify `keyGenerator` IPv6 handling with `trust proxy: 1`. |
| **8** | `build(deps): bump multer from 1.4.5-lts.2 to 2.5.0 in /backend` | `app/dependabot` | `MERGEABLE` | **Rework / Test in Phase 2** | Major bump (`1.x -> 2.x`); fixes Multer 1.x CVEs, verify `upload.js` and `t2-security` file upload tests. |
| **10** | `build(deps-dev): bump jsdom from 29.1.1 to 31.0.1 in /frontend` | `app/dependabot` | `MERGEABLE` | **Merge with test** | Dev dependency bump; verify `vitest run` passes under Node 22/25. |

---

## 2. Security Findings

### [BLOCKER-1] Cross-site `SameSite=none` cookies break login on Safari & privacy browsers
- **File:** `backend/controllers/authController.js:22-30, 134-141`, `backend/routes/githubRoutes.js:84-90, 114-119`
- **Why it matters:** `cookieOptions()` sets `sameSite: isProd ? 'none' : 'lax'` without a `domain` attribute. When frontend is on `*.vercel.app` and backend is on `*.onrender.com`, Safari ITP, Firefox ETP, and Chrome Incognito block third-party `SameSite=none` cookies.
- **Fix:** Deploy frontend at `app.yourdomain.com` and backend at `api.yourdomain.com` (same-site). Set `domain: '.yourdomain.com'`, `sameSite: 'lax'`, `secure: isProd`, `httpOnly: true`.

### [BLOCKER-2] Local disk upload fallback in production loses files on Render redeploys
- **File:** `backend/config/cloudinary.js:30-38, 56-96`, `backend/server.js:422-434`
- **Why it matters:** Without `CLOUDINARY_*` keys, `uploadTeamAsset` writes to `backend/uploads/` on local disk and `uploadImageBuffer` embeds base64 `data:` URIs in MongoDB. Render's filesystem is ephemeral and wiped on every deploy.
- **Fix:** In `validateProductionEnv()` (`backend/server.js:422`), fail fast if `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, or `CLOUDINARY_API_SECRET` are missing in production.

### [BLOCKER-3] Unverified emails can use AI, uploads, and team actions; no Turnstile/bot protection
- **File:** `backend/controllers/authController.js:46-105`, `backend/routes/aiRoutes.js`, `backend/routes/fileRoutes.js`
- **Why it matters:** `register` sets `emailVerified: false` but immediately logs the user in and allows AI calls, file uploads, and team creation. Combined with no Turnstile/CAPTCHA on `/register`, `/login`, `/forgot`, bots can create unlimited accounts to drain Gemini/Cloudinary quotas.
- **Fix:** Add Cloudflare Turnstile verification on `/register`, `/login`, `/forgot`; require `req.user.emailVerified === true` before AI and file upload routes.

### [BLOCKER-4] Missing global daily AI cap & unvalidated Gemini JSON output written to MongoDB
- **File:** `backend/controllers/aiController.js:19-41, 200-218`, `backend/services/aiService.js:26-45`
- **Why it matters:**
  1. `enforceDailyQuota` only checks per-user usage (`AI_DAILY_QUOTA=50`), not a global daily cap across all users.
  2. `planTasks` (`aiController.js:200-218`) parses Gemini JSON with `parseJsonSafely` and writes directly to `Task.create()` without validating the parsed array/objects with a strict Zod schema.
- **Fix:** Add a global daily AI cap (e.g. `AI_GLOBAL_DAILY_QUOTA`) with an 80% alert log/email, and validate all Gemini JSON responses with Zod schemas before persisting or returning.

### [HIGH-1] Critical MongoDB driver vulnerabilities (`npm audit --omit=dev`)
- **File:** `backend/package.json` (`mongoose`)
- **Why it matters:** `npm audit --omit=dev` reports **2 critical** advisories in `mongodb` (`GHSA-qmhq-mh7j-xr7c` SRV validation redirect; `GHSA-77w5-j825-v4qm` timeout reply exposure).
- **Fix:** Upgrade `mongoose` to a patched release (`>=9.13.4` or latest `8.x` with `mongodb >=6.22.0`), then re-run `npm test`.

### [HIGH-2] No JWT revocation on password change, password reset, or suspension
- **File:** `backend/middleware/auth.js:18-31`, `backend/controllers/authController.js:243-299`
- **Why it matters:** Changing or resetting a password does not invalidate existing `token` cookies (`7d` TTL). Also `logout` does not revoke the token server-side.
- **Fix:** Add `tokenVersion` (or `passwordChangedAt`) on `User`, include `v` in `signToken`, and verify it in `protect()` and `io.use()` (`server.js:66-81`).

### [HIGH-3] Socket.IO `io.use` does not check `user.suspended`, and `meeting:chat`/`meeting:signal` lack rate limits
- **File:** `backend/server.js:66-81, 239-266`
- **Why it matters:**
  1. `io.use` verifies JWT and sets `socket.userId` without checking the DB if the user exists or `user.suspended === true`.
  2. `meeting:chat` and `meeting:signal` have no per-socket rate limits (unlike `whiteboard:draw`).
- **Fix:** Load user status in `io.use` (reject if missing/suspended) and add per-socket rate limiting for `meeting:chat` and `meeting:signal`.

### [HIGH-4] `GET /api/github/oauth/callback` requires `protect` cookie, which can fail on cross-site redirects
- **File:** `backend/routes/githubRoutes.js:104`
- **Why it matters:** OAuth callback is a top-level navigation from `github.com`. With `SameSite=none`, some browsers drop cookies on redirect chains, causing 401 on callback. Moving to same-site `SameSite=lax` cookies (`app.DOMAIN` / `api.DOMAIN`) fixes this.

### [HIGH-5] No login lockout/backoff & `User` `notificationPreferences` / `email` privacy
- **File:** `backend/controllers/authController.js:107-132`, `backend/controllers/fileController.js:88, 109`
- **Why it matters:** `authLimiter` allows 30 login attempts per 15 min per IP with no per-account backoff/lockout. Also `fileController` populates `uploadedBy` with `email` (`line 88, 109`).
- **Fix:** Add per-account failed login counter + exponential backoff/lockout; omit `email` from non-admin `populate()` projections.

### [MEDIUM-1] Chat & file abuse controls missing (report/block, per-team file quota)
- **File:** `backend/controllers/chatController.js`, `backend/controllers/fileController.js`
- **Why it matters:** No message/user report or block mechanism, no organizer moderation view, and no per-team file count or total storage quota (`fileController.js:42-93`).
- **Fix:** Add report/block endpoints + organizer moderation queue, Socket/REST chat rate limits, and a per-team file count/storage quota.

### [MEDIUM-2] Missing startup fail-fast checks for Resend & LiveKit in production
- **File:** `backend/server.js:422-434`
- **Why it matters:** `validateProductionEnv()` only checks `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`. Missing `RESEND_API_KEY`, `CLOUDINARY_*`, or `GEMINI_API_KEY` only fail at runtime.
- **Fix:** Fail fast on required production keys (and log explicit warnings for optional ones).

---

## 3. SEO, Accessibility, Legal & Frontend Findings

### [BLOCKER-5] Missing SEO meta tags, Open Graph/Twitter cards, `robots.txt`, `sitemap.xml`, `<noscript>`
- **File:** `frontend/index.html:1-20`
- **Why it matters:** `index.html` only has `<title>` and `<meta name="viewport">`. Lighthouse SEO scored **82** due to missing `<meta name="description">`. Social shares on WhatsApp/LinkedIn show bare links.
- **Fix:** Add `<meta name="description">`, Open Graph & Twitter meta tags + preview image, canonical URL, `robots.txt`, `sitemap.xml`, and `<noscript>` fallback.

### [BLOCKER-6] Missing Privacy Policy, Terms of Service, Cookie Notice, and User Data Export
- **File:** `frontend/src/App.jsx`, `backend/routes/userRoutes.js`
- **Why it matters:** Public sign-up with personal data requires Privacy Policy, Terms, and Cookie Notice pages (including India's DPDP Act). Account deletion (`DELETE /api/users/:id`) exists, but self-service data export (`GET /api/users/me/export`) is missing.
- **Fix:** Add `/privacy`, `/terms` pages, cookie notice, and `GET /api/users/me/export`.

### [HIGH-6] `Demo · Connect API` & `demoAdapter.js` should be hidden/excluded in production domain builds
- **File:** `frontend/src/components/BauhausMenu.jsx:17-18, 102-110, 132-171`, `frontend/src/pages/Login.jsx:95-111`
- **Why it matters:** Currently gated on `hostname.endsWith('github.io')`, which is good for custom domain deploys, but `demoAdapter.js` is still bundled into the production JS build.
- **Fix:** Gate `demoAdapter` behind `import.meta.env.VITE_ENABLE_DEMO === 'true'` so it is tree-shaken out of production Vercel builds.

### [HIGH-7] Large `livekit` bundle (`742.42 kB` / `203.38 kB` gzip) & `LiveMeeting.jsx` eager CSS
- **File:** `frontend/vite.config.js:17-22`, `frontend/src/pages/LiveMeeting.jsx:4-5`
- **Why it matters:** `LiveMeeting` is lazy-loaded in `App.jsx:33`, which keeps initial load smaller, but `@livekit/components-react` + `livekit-client` is `742 kB` and `ProjectWorkspace.jsx` is not code-split for its whiteboard/GitHub panel.
- **Fix:** Keep `LiveMeeting` lazy-loaded, lazy-load `DocumentViewer` (which imports `jszip`, `97.26 kB`), and add skeleton loaders across pages.

### [MEDIUM-3] Contrast ratio on `#E0322D` / `--ink-muted` & `StaggeredMenu` focus trap
- **File:** `frontend/src/index.css:10-28, 460-570`, `frontend/src/components/StaggeredMenu.jsx:350-476`
- **Why it matters:**
  - `--accent` is `#C9261F` in light mode (good, >= 4.5:1 on `#F4F4F0`), but `live-dot` / `.pl1` / `.btn-red` / dark mode `--accent` use `#E0322D` (check contrast on `#F4F4F0` for any text).
  - `StaggeredMenu` has `Esc` close, `aria-expanded`, `aria-controls`, `inert`, and focus restoration, which is great, but lacks a Tab focus trap inside the open drawer.

### [MEDIUM-4] `ThemeContext` ignores OS `prefers-color-scheme: dark`
- **File:** `frontend/src/context/ThemeContext.jsx`, verified in Playwright emulation (`darkClassPresentOnSystemDark: false`)
- **Why it matters:** Users with OS dark mode enabled get light mode unless they manually click the toggle.

### [MEDIUM-5] Test Coverage & CI Gaps
- **Files:** `frontend/package.json` (12 tests, no E2E, no lint script), `.github/workflows/ci.yml` (no `eslint` step, no Playwright E2E).

---

## 4. Browser Findings (Local Playwright + Lighthouse Audit)

Executed locally against `MongoMemoryServer` (seeded via `backend/utils/seed.js`), Express backend (`:5000`), and Vite frontend (`:5173`). Artifacts and 34 screenshots saved in `docs/audit-browser/`.

1. **Console & Network Errors:**
   - **Public routes (`/`, `/login`, `/register`, `/forgot-password`, `/events`, `/showcase`):** Every page logs **two `401 (Unauthorized)`** console errors from `GET /api/auth/me` on mount (triggered by `AuthContext` + `React.StrictMode`). *Fix:* Return `200 { authenticated: false, user: null }` from a `/api/auth/session` endpoint (or suppress `401` on initial check).
   - **Workspace & Submit routes (`/teams/:id/workspace`, `/teams/:id/submit`):** Return `403 (Forbidden)` on `GET /api/github/repos?owner=hacksync-demo&repo=campuspulse-ai` because the seeded demo repo does not exist on GitHub.
2. **Responsive & Overflow (`360px` and `1366px`):**
   - **0 horizontal overflow** detected across all 19 route/role checks at both `360x800` and `1366x900`.
3. **RBAC & IDOR Verification (as `student@hacksync.ai`):**
   - `GET /api/admin/stats` → **403** (Pass)
   - `GET /api/admin/teams` → **403** (Pass)
   - `GET /api/users` → **403** (Pass)
   - `POST /api/events/remind` → **403** (Pass)
   - `GET /api/tasks?team=<teamAlphaId>` → **403** (Pass)
   - `GET /api/chat/<teamAlphaId>` → **403** (Pass)
   - `GET /api/files/team/<teamAlphaId>` → **403** (Pass)
   - `GET /api/meetings/team/<teamAlphaId>` → **403** (Pass)
4. **Cookies & Storage:**
   - `token` cookie: `httpOnly: true`, `sameSite: "Lax"` (in `development`), `secure: false` (expected on `http://localhost`; becomes `SameSite=none; Secure` in `production` — see Blocker-1).
   - `localStorage`: only `hacksync_theme`. `sessionStorage`: empty. **No JWT in browser storage.**
5. **Emulation (`prefers-reduced-motion` & Dark Mode):**
   - `prefers-reduced-motion: reduce` stops CSS keyframe animations (`animationName: "none"`).
   - `colorScheme: 'dark'` does not auto-enable `.dark` class; manual toggle sets `.dark` properly.
6. **Lighthouse (Mobile, 360x800, Local Vite Dev Server):**
   - `/` (Home): Performance **57**, Accessibility **100**, Best Practices **96**, SEO **82**
   - `/login`: Performance **56**, Accessibility **100**, Best Practices **96**, SEO **82**
   - `/showcase`: Performance **52**, Accessibility **100**, Best Practices **96**, SEO **82**

---

## 5. Manual Two-Device Real-Time & LiveKit Test Checklist

Headless single-browser checks cannot verify real multi-device media/WebRTC. Before public launch, test these **by hand** using two separate devices (e.g., laptop + phone, or two laptops on different networks):

1. **Team Chat (`TeamChat.jsx`):**
   - Open `/teams/:id/chat` on Device A (Leader) and Device B (Member).
   - Switch channels (`#general`, `#backend`, `#frontend`, `#design`) and send messages both ways.
   - Verify instant delivery without page refresh, correct sender alignment, and persistence after hard reload.
2. **Collaborative Whiteboard (`ProjectWorkspace.jsx`):**
   - Open `/teams/:id/workspace` on Device A and Device B.
   - Draw strokes on Device A → confirm red strokes appear live on Device B (`whiteboard:draw`), and vice versa.
   - Refresh Device B → confirm persisted strokes reload from MongoDB (`#403E3F`).
   - Click **Clear** on Device A → confirm canvas clears on both devices.
3. **LiveKit Two-Device Audio, Video & Screen Share (`LiveMeeting.jsx`):**
   - Configure `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET` in backend `.env`.
   - Start a meeting on Device A and join the same `/meetings/:meetingId` on Device B.
   - Verify `/api/meetings/:id/token` returns `200` with `{ configured: true, token, serverUrl }`.
   - Confirm bidirectional **camera video**, **microphone audio** (no echo/feedback loop), **mute/unmute**, **screen sharing** from Device A visible on Device B, and **participant list** updates when Device B joins/leaves.
   - Click **End Meeting** as host on Device A → confirm Device B receives `meeting:ended` and disconnects cleanly.
4. **Live Slide-Sync (`DocumentViewer.jsx` + `LiveMeeting.jsx`):**
   - Upload a `.pptx` and `.pdf` in `/teams/:id/files`.
   - In the live meeting, click **Present** as host on Device A and advance slides (`Next →` / `← Prev`).
   - Confirm Device B automatically opens the presentation and follows the exact slide/page number in real time (`meeting:present`, `meeting:slide`, `meeting:stop-present`).
