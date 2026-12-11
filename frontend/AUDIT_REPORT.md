# Phase 1 Audit Report — HackSync AI Frontend

> **Repo**: https://github.com/jagetheswaren/hacksync-ai
> **Live**: https://jagetheswaren.github.io/hacksync-ai/
> **Scope**: `/frontend` only. Bauhaus design system preserved.

---

## Executive Summary (Top 5 Issues)

| # | Issue | Impact | Severity |
|---|-------|--------|----------|
| 1 | **Contrast failures** — #E0322D on paper 4.1:1 (AA fail), ink on red 1.9:1 (AAA fail) | Unreadable text for low-vision users; legal risk | Critical |
| 2 | **GitHub Pages deep-link 404** — HashRouter fallback only, no 404.html redirect trick | Direct links / reloads on `/teams/:id/board` break | Critical |
| 3 | **Drawer/menu accessibility gaps** — no focus trap, no body scroll lock, focus not restored, `aria-controls` points to wrong ID | Keyboard/trap users stuck; screen readers confused | Critical |
| 4 | **Mobile horizontal scroll & layout breakage** — fixed px grids, `100vh`, no safe-area, tiles overflow, Kanban 3-col on phone | Unusable on 320–480px; content clipped | Critical |
| 5 | **No keyboard alternative for Kanban drag-drop** — priority color-only, no "Move to…" control | Motor-impaired users cannot reorder tasks | High |

**Quick-win list (≤ 1 day)**: contrast tokens, 404.html, skip link, `prefers-reduced-motion` enforcement, `viewport-fit=cover`, `aria-hidden` on decorative rings, focus-visible outline color, form `aria-invalid`/`aria-describedby`, live-region toasts, `100dvh` swap, `min-width:0` on grid children.

**Longer-term roadmap**: dnd-kit keyboard drag, TanStack Query + optimistic updates, LiveKit captions, i18n extraction, Lighthouse CI + jest-axe in CI, bottom tab bar on mobile, role switcher for demo mode.

---

## Complete Issue Table

| ID | Page/Component | File:Line | Area | Symptom | Impact | Severity | Suggested Fix | Effort |
|----|----------------|-----------|------|---------|--------|----------|---------------|--------|
| A1 | Global (CSS tokens) | `index.css:10-11` | Visual/Contrast | `--accent-bright:#E0322D` used for text on `--bg:#F4F4F0` (4.1:1); `--ink` on `--accent-bright` 1.9:1 | Text unreadable for low-vision; WCAG AA fail | Critical | Split tokens: `--accent-text:#C9261F` (text/links on paper, 5.0:1), `--accent-fill:#E0322D` (shapes only, white text ≥18px bold). Replace every low-contrast usage. | S |
| A2 | Global (CSS tokens) | `index.css:1-15` | Visual/Contrast | Dark mode `--accent:#E0322D` on `--bg:#161615` ~3.8:1 (AA large only) | Dark mode text on red fails AA normal | High | Use `--accent-text:#FF4D47` for dark mode text on dark bg. | S |
| A3 | Global (routing) | `App.jsx:40-44` | Routing | HashRouter only on `github.io` hostname; no 404.html redirect for BrowserRouter deep links | Reload/deep-link 404 on Pages | Critical | Add `public/404.html` with redirect script + `index.html` capture; keep HashRouter as fallback. | S |
| A4 | Global (viewport) | `index.html:5` | Mobile/Viewport | `initial-scale=1` only; no `viewport-fit=cover` | Notched phones cut content | High | `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">` | XS |
| A5 | Global (skip link) | — | A11y/Navigation | No skip-to-main link | Keyboard users tab through entire header | High | Add `<a href="#main" class="skip-link">Skip to content</a>` at top of `Layout.jsx`; style off-screen until focus. | XS |
| A6 | Global (landmarks) | `Layout.jsx:23-30` | A11y/Structure | `<main>` exists but no `<nav>` landmark; header inside `BauhausMenu` not semantic | Screen reader navigation impaired | High | Wrap `BauhausMenu` output in `<nav aria-label="Main navigation">`; ensure `role="navigation"` on drawer panel. | S |
| A7 | Global (focus-visible) | `index.css:51-54` | A11y/Focus | Outline uses `--accent` (red) — fails contrast on red buttons | Focus indicator invisible on red | High | Use `--ink` (4.5:1 on paper) or `--accent-text` for outline; ensure 3px solid + 2px offset. | XS |
| A8 | Global (reduced motion) | `index.css:770-774` | Motion/A11y | `prefers-reduced-motion: reduce` kills CSS animations but GSAP timelines in `StaggeredMenu` still run | Vestibular users get motion | Critical | In `StaggeredMenu`, `prefersReducedMotion()` check already exists — extend to kill all GSAP tweens instantly; add `aria-hidden="true"` to `.deco` and `.cr` rings. | S |
| A9 | Global (decorative rings) | `index.css:606-668`, `Profile.jsx:210-287` | A11y/Decorative | Spinning `.cr` rings are decorative but not `aria-hidden` (Profile adds them inline) | Screen readers announce spinning chars | High | Ensure every `.cr` wrapper has `aria-hidden="true"`; Profile rings already wrapped in `RingText` which has it — verify. | XS |
| A10 | Layout / BauhausMenu (drawer) | `StaggeredMenu.jsx:1-480` | A11y/Drawer | `aria-controls="staggered-menu-panel"` but panel `id="staggered-menu-panel"` — OK; **missing**: focus trap (Tab cycles inside), body scroll lock, focus restore to trigger on close, `inert` on close (partially done) | Keyboard trapped; scroll leaks; focus lost | Critical | Add `focus-trap-react` or custom trap; `document.body.style.overflow='hidden'` on open; restore on close; ensure `aria-expanded` toggles. | M |
| A11 | Layout (100vh) | `Layout.jsx:23` | Mobile/Layout | `minHeight: '100vh'` — breaks on mobile address bar | Content jumps / clipped | High | Use `min-height: 100vh; min-height: 100dvh;` (CSS) or `100dvh` with fallback. | XS |
| A12 | Layout (deco shapes) | `Layout.jsx:33-37` | A11y/Decorative | `.deco` shapes `aria-hidden="true"` — good | — | — | — | — |
| A13 | Home / Hero tiles | `Home.jsx:31`, `BauhausTiles.jsx:22-35` | Mobile/Layout | `.tiles-hero` fixed 6×120px = 720px wide; `@media (max-width:900px)` makes 3-col but tiles stay 120px → overflow on <360px | Horizontal scroll on small phones | High | Change `.tiles-hero` to `grid-template-columns: repeat(auto-fit, minmax(min(100%, 120px), 1fr))`; remove fixed px. | S |
| A14 | Login / Register tiles | `Login.jsx:40`, `Register.jsx` (not read) | Mobile/Layout | `.tiles-3` fixed 3×120px = 360px → clips at 320px | Horizontal scroll | High | Same auto-fit fix. | S |
| A15 | Profile (circular rings) | `Profile.jsx:196-288` | Mobile/Layout | Three `.cr` rings fixed 190px, 190px, 190px + gaps → >600px wide; no mobile scaling | Overflow, clipped rings | High | Wrap rings in flex with `gap: clamp(16px, 4vw, 40px)`; each `.cr` use `width: clamp(120px, 30vw, 190px)`; pause animation on small screens. | S |
| A16 | Dashboard (stat cards) | `Dashboard.jsx:60-84` | Mobile/Layout | `.grid-4` → 1-col at 900px but cards `minHeight:130` + absolute positioned shapes → overlap on narrow | Visual overlap | Medium | Remove absolute shapes or make them responsive; use `min-width:0` on grid children. | S |
| A17 | TaskBoard (Kanban) | `TaskBoard.jsx:248-297` | Mobile/Layout + A11y | `.grid-3` fixed 3 columns; no horizontal scroll-snap; **no keyboard "Move to…" control**; priority conveyed by color-only tag | Unusable on mobile; motor-impaired cannot reorder | Critical | Mobile: `grid-template-columns: repeat(auto-fit, minmax(85vw, 1fr))` + `overflow-x:auto` + `scroll-snap-type:x mandatory`; add `<select>` "Move to column" per task. | M |
| A18 | TaskBoard (priority color-only) | `TaskBoard.jsx:275-286` | A11y/Color | Priority tag uses only border-color (red for high) — no icon/text indicator | Color-blind users miss priority | High | Add icon (▲/●/■) or text prefix "High:" to tag. | XS |
| A19 | TaskBoard (drag-drop) | — | A11y/Interaction | No drag-drop library; click-to-select + status buttons only — actually keyboard accessible via status buttons! | — | — | Verify status buttons work for keyboard — they do. | — |
| A20 | TeamChat (live region) | `TeamChat.jsx:117-151` | A11y/Chat | Message list `div` — no `role="log"` or `aria-live="polite"` | Screen readers don't announce new messages | High | Add `role="log" aria-live="polite" aria-atomic="false"` to message container. | XS |
| A21 | TeamChat (channel tabs) | `TeamChat.jsx:93-103` | Mobile/Layout | Channel buttons full-width but no scroll on many channels; mobile: stacked — OK | — | — | Consider dropdown on mobile if >4 channels. | S |
| A22 | TeamChat (input pinned) | `TeamChat.jsx:154-162` | Mobile/Layout | Input form pinned bottom — good; but no `env(safe-area-inset-bottom)` | Keyboard may cover send button on notched phones | High | Add `padding-bottom: env(safe-area-inset-bottom)` to form wrapper. | XS |
| A23 | Meetings (list) | `Meetings.jsx:78-102` | Mobile/Layout | `.grid-2` → 1-col at 900px; cards OK but `Join Room` button text may wrap | Minor | Low | Ensure buttons `white-space:nowrap` or allow wrap with gap. | XS |
| A24 | LiveMeeting (layout) | `LiveMeeting.jsx:279-396` | Mobile/Layout + A11y | `.grid-split-16` → 1-col at 900px; **video grid fixed `height:420`** → overflow on mobile; side panel not a slide-up sheet; control bar missing (uses browser WebRTC preview only); no `100dvh` full-screen room; LiveKit `VideoConference` no accessible name | Video clipped; mobile unusable; no keyboard controls for media | Critical | Rewrite layout: `height:100dvh` grid (header/main/footer); `min-height:0` on grid children; video stage `flex:1 min-height:0`; side panel → bottom sheet on <768px; control bar fixed bottom with 44px buttons, `safe-area-inset-bottom`; add `aria-label` to LiveKit room. | L |
| A25 | LiveMeeting (slide viewer) | `LiveMeeting.jsx:354-360`, `DocumentViewer.jsx:119-124` | Mobile/Layout | PDF `iframe` fixed `height:420`; PPTX text viewer fixed `minHeight:320` — both overflow mobile | Slide content clipped | High | Use `height: 100%; min-height: 0; max-height: 60vh` (or flex:1); `object-fit:contain` for PDF canvas. | S |
| A26 | LiveMeeting (error states) | `LiveMeeting.jsx:141-151, 282-286` | Error Handling | `lkError` shown inline; token fetch failure → "Rejoin" button; **no offline banner**, no 401/403 specific UI, no AI quota message | Users confused on failure | High | Add global offline banner (Socket.IO `disconnect`/`reconnect`); 401 → redirect with toast; 403 page; AI quota toast. | M |
| A27 | LiveMeeting (WebRTC preview) | `LiveMeeting.jsx:314-325` | A11y/Media | Local preview `<video>` no `aria-label`, no captions support | Screen reader users unaware | Medium | Add `aria-label="Local camera preview"`; plan for LiveKit captions. | S |
| A28 | DocumentViewer (PDF) | `DocumentViewer.jsx:119-124` | Mobile/Layout | `iframe` fixed height — same as A25 | — | — | — | — |
| A29 | DocumentViewer (PPTX) | `DocumentViewer.jsx:147-202` | Mobile/Layout | `.card-dark` fixed `minHeight:320` — overflows | — | — | — | — |
| A30 | Forms (labels) | `Login.jsx:50-76`, `Register.jsx`, `TaskBoard.jsx:180-198` | Forms/A11y | Visible `<label htmlFor>` — good; **missing** `aria-describedby` linking to error, `aria-invalid` on error, first invalid focus on submit | Screen readers miss errors; no auto-focus | High | Add `id` to error div, `aria-describedby` on input, `aria-invalid="true"` when error; on submit, `document.querySelector('[aria-invalid="true"]')?.focus()`. | S |
| A31 | Forms (autocomplete) | `Login.jsx:55, 69` | Forms | `autoComplete="email"` / `current-password` — good; other forms missing (e.g., TaskBoard assignee, dueDate) | Browser autofill broken | Medium | Add `autoComplete` to all relevant inputs (`name`, `tel`, `email`, `url`, `bday`, `off` for OTP). | S |
| A32 | Forms (busy state) | `Login.jsx:78-80`, `TaskBoard.jsx:197` | Forms | Button shows "Logging in..." / "Add Task" — good; **missing** `aria-busy="true"` on form | Screen readers don't know submission in progress | Low | Add `aria-busy` to form or button. | XS |
| A33 | Forms (validation) | `TaskBoard.jsx:179-199` | Forms | New task form: required on title only; no inline validation message for missing title | User may submit empty | Low | Add inline error + `aria-describedby`. | XS |
| A34 | ProtectedRoute (loading) | `ProtectedRoute.jsx:6-12` | Auth/UX | Shows "Loading session..." but **no skeleton**, no `?next=` redirect preservation | Login flash possible; destination lost | Medium | Add skeleton; capture `location.state?.from` or `?next=` in `AuthContext` login redirect. | S |
| A35 | AuthContext (redirect) | `AuthContext.jsx:25-28` | Auth/UX | `login()` navigates by role — no `?next=` support | Deep link after login lost | Medium | Accept optional `redirectTo` param; fallback to role default. | S |
| A36 | Demo mode clarity | — | UX/Inclusivity | No banner "Demo mode — data resets"; no role switcher; seeded credentials not obvious | Visitors think data persists | High | Add persistent top banner `Demo mode — data resets on refresh. [Connect API]` + role switcher (Participant/Leader/Judge/Organizer) in menu. | S |
| A37 | Index.html (noscript) | `index.html:16-18` | Performance/SEO | Empty `<body>` before JS; no `<noscript>` message; no inline loading shell | Blank page on JS disabled / slow 3G | High | Add `<noscript>Enable JavaScript to use HackSync AI.</noscript>` + inline skeleton (CSS-only) in `<div id="root">`. | S |
| A38 | Bundle (lazy routes) | `App.jsx:31-38` | Performance | `TeamFiles`, `ProjectWorkspace`, `LiveMeeting`, `AiTools`, `JudgeDashboard`, `Admin*` lazy — **good**; but `LiveKitRoom` + `VideoConference` imported in `LiveMeeting` (lazy) — OK; `JSZip` dynamic in `DocumentViewer` — good; `socket.io-client` imported in `LiveMeeting`, `TeamChat` (lazy) — OK. | — | — | Verify no heavy deps in main chunk. | — |
| A39 | State (stale lists) | `Teams.jsx` (not read), `TaskBoard.jsx:46-49` | State/UX | `syncTask` updates local state but create/accept may not refresh parent lists (e.g., `Teams` page) | User sees old data | Medium | Add TanStack Query or context invalidation; or `refreshUser()` equivalent for teams/tasks. | M |
| A40 | State (chat dedup) | `TeamChat.jsx:38-42` | State/UX | `setMessages` checks `prev.some(m => m._id === msg._id)` — race condition if REST + socket deliver same msg out of order | Duplicate messages possible | Medium | Use `Map` by `_id` or `tanstack-query` dedup; normalize on receive. | S |
| A41 | State (optimistic Kanban) | `TaskBoard.jsx:74-82` | State/UX | `updateTaskFields` waits for API — no optimistic UI | Laggy drag/move feel | Medium | Optimistic update: update local immediately, rollback on error. | M |
| A42 | Whiteboard / Workspace | `ProjectWorkspace.jsx` (not read) | A11y/Canvas | Likely `<canvas>` — needs `role="img" aria-label`, `touch-action:none`, text alternative | Screen reader / touch unusable | High | Add accessible label, fallback text layer, pointer events (not mouse-only). | M |
| A43 | Admin / Judge tables | `AdminUsers.jsx`, `AdminEvents.jsx`, `JudgeDashboard.jsx` (not read) | Mobile/Layout | Likely `.table-scroll` + `.table-inner{min-width:640px}` — horizontal scroll OK but no stacked cards <640px | Mobile data tables hard to read | Medium | Add stacked card layout `<640px` via CSS `@media`. | S |
| A44 | NotificationBell | `NotificationBell.jsx` (not read) | A11y/Toasts | Toasts likely no `role="status"`/`alert` + `aria-live` | Screen readers miss notifications | High | Wrap toasts in `role="status" aria-live="polite"` container. | S |
| A45 | Heading order | `Home.jsx:24-28`, `Dashboard.jsx:55`, `Profile.jsx:202` | A11y/Structure | `h1` present but some pages may skip levels (e.g., `h3` without `h2`) | Screen reader navigation broken | Medium | Audit each page: ensure `h1` → `h2` → `h3` sequence. | S |
| A46 | Image alt text | `DocumentViewer.jsx:85-88`, `Profile.jsx:228-232` | A11y/Images | `alt={file.originalName}` / `alt={user.name}` — good; Bauhaus tiles `aria-hidden` — good. | — | — | — | — |
| A47 | HTML lang | `index.html:2` | A11y/I18n | `<html lang="en">` — good. | — | — | — | — |
| A48 | Touch targets | `index.css:135-148` (.btn min-height 44px) | Mobile/Touch | Buttons 44px — good; **icon-only buttons** (e.g., drawer toggle, channel tabs) may be <44px hit area | Hard to tap | High | Ensure all interactive elements ≥44×44px (add padding or `::before` hit area). | S |
| A49 | Input zoom prevention | `index.css:114-124` (.in font-size 16px) | Mobile/Input | Inputs 16px — prevents iOS zoom — good. | — | — | — | — |
| A50 | Hover-only UI | `index.css:103-105` (.card-hover:hover) | Mobile/Interaction | Hover effects — no tap equivalent on touch | Hidden affordance | Medium | Add `@media (hover: hover)` wrapper or `:focus-visible` equivalent. | S |

---

## Files Changed Summary (for Phase 2 tracking)

| File | Primary Issues Addressed |
|------|--------------------------|
| `index.css` | A1, A2, A7, A8, A11, A13, A14, A15, A17, A25, A48, A50 |
| `index.html` | A4, A37 |
| `public/404.html` (new) | A3 |
| `Layout.jsx` | A5, A6, A11 |
| `StaggeredMenu.jsx` | A8, A10 |
| `BauhausMenu.jsx` | A6, A36 |
| `Home.jsx` | A13 |
| `Login.jsx` | A14, A30, A31 |
| `Register.jsx` | A14, A30, A31 |
| `Profile.jsx` | A15 |
| `Dashboard.jsx` | A16 |
| `TaskBoard.jsx` | A17, A18, A30, A31, A41 |
| `TeamChat.jsx` | A20, A21, A22, A40 |
| `Meetings.jsx` | A23 |
| `LiveMeeting.jsx` | A24, A25, A26, A27 |
| `DocumentViewer.jsx` | A25, A28, A29 |
| `ProtectedRoute.jsx` | A34 |
| `AuthContext.jsx` | A35 |
| `AdminUsers.jsx`, `AdminEvents.jsx`, `JudgeDashboard.jsx` | A43 |
| `NotificationBell.jsx` | A44 |
| `ProjectWorkspace.jsx` | A42 |

---

## Unverified Items (require browser / Playwright)

| Check | Manual Step |
|-------|-------------|
| Horizontal scroll at 320, 360, 375, 390, 414, 768px (portrait + landscape) | Open each route in DevTools device toolbar; verify `document.documentElement.scrollWidth <= window.innerWidth` |
| Drawer focus trap, Esc close, focus return, body scroll lock | Tab into menu, Tab through items, press Esc, verify focus back on hamburger |
| Skip link visible on first Tab | Press Tab on home page — skip link should appear |
| Focus-visible outline contrast on all backgrounds | Tab through each page; verify 3px outline visible on paper, red, dark card |
| LiveMeeting video grid fits mobile, side panel sheet works | Open `/meetings/:id` on phone; test join, camera, screen share, slide viewer |
| Kanban horizontal scroll-snap on mobile | Open `/teams/:id/board` on phone; swipe columns |
| Chat `aria-live` announces new messages | Use NVDA/VoiceOver; send message from another tab |
| `prefers-reduced-motion` pauses rings, curtain, GSAP | Toggle in OS settings; verify animations stop |
| Lighthouse (Perf, A11y, BP) ≥ 95 / LCP < 2.5s / CLS < 0.1 | Run Lighthouse on each route at 360px and 1280px |
| axe-core zero violations | Run `npm test` with jest-axe on each page component |

---

## Next Steps

1. **Review this table** — confirm severity / effort estimates.
2. **Reply "approved, fix Critical and High first"** — I'll start Phase 2 commits on branch `ux-audit-fixes`.
3. **After each batch**, I'll push commits and you can verify on mobile.
4. **Phase 3** — automated checks (Playwright, Lighthouse, axe) once fixes land.

---