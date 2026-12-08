# HackSync AI — Production Deployment Checklist

## 1. MongoDB Atlas
1. Create an Atlas cluster and a dedicated database user (`readWrite` on `hacksync_ai` only).
2. Restrict **Network Access** to your Render egress IPs (or VPC peering).
3. Copy the SRV connection string to `MONGO_URI` in Render.
4. Mongoose indexes are defined on `User`, `Team`, `Event`, `Submission`, `Task`, `File`, `Message`, `Notification`, `AiLog`, `EmailLog`, and `AuditLog`.

## 2. Backend on Render (`render.yaml`)
1. Connect the GitHub repository to Render using `render.yaml` (`rootDir: backend`).
2. Set required secrets in Render Environment:
   - `NODE_ENV=production`
   - `MONGO_URI=...`
   - `JWT_SECRET=<64+ random hex chars>`
   - `CLIENT_URL=https://<your-vercel-domain>,https://jagetheswaren.github.io` (exact origins, comma-separated if connecting both Vercel and GitHub Pages, no trailing slashes)
   - `GEMINI_API_KEY=...`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
   - `LIVEKIT_URL`, `LIVEKIT_API_KEY`, `LIVEKIT_API_SECRET`
   - `RESEND_API_KEY` + verified sender `RESEND_FROM`
   - `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET`, `GITHUB_CALLBACK_URL=https://<render-host>/api/github/oauth/callback`
   - `SENTRY_DSN` *(optional error monitoring)*
3. Health check is configured at `/api/health`. Note that `backend/utils/seed.js` refuses to execute when `NODE_ENV=production`.

## 3. Frontend on Vercel (`frontend/vercel.json`)
1. Deploy `frontend` on Vercel (`Build Command: npm run build`, `Output Directory: dist`).
2. Set `VITE_API_URL=https://<your-render-backend>.onrender.com/api`.
3. `frontend/vercel.json` rewrites all SPA routes to `/index.html`.
4. Note: Cross-site cookies require HTTPS on both Vercel and Render (`SameSite=none; Secure` + exact `CLIENT_URL` CORS & Origin header check).

## 4. Monitoring & Uptime
1. Configure UptimeRobot (HTTP GET every 5 minutes) against `https://<your-render-backend>.onrender.com/api/health`.
2. Configure `SENTRY_DSN` to capture 5xx backend errors with sensitive headers/fields scrubbed (`monitoring.js`).
