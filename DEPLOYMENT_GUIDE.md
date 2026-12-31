# TaskFlow — Production Deployment Guide (Vercel + Supabase)

## 1. Prerequisites
- GitHub repository containing the TaskFlow codebase (with `.env` excluded by `.gitignore`).
- A provisioned Supabase project with migrations `0001_types_and_tables.sql` through `0005_triggers_and_rpc.sql` executed.
- A Vercel account connected to your GitHub repository.
- **Security Note:** Never add `SUPABASE_SERVICE_ROLE_KEY`, `sb_secret_*`, or database passwords to Vercel frontend environment variables.

## 2. Vercel Configuration (`vercel.json`)
TaskFlow includes `vercel.json` at the repository root with:
- **Framework Preset:** `Vite`
- **Build Command:** `npm run build`
- **Output Directory:** `dist`
- **SPA Fallback Rewrite:** Routes all non-asset paths to `/index.html` so direct URL access and browser refreshes work on `/app/*`, `/auth/callback`, `/reset-password`, and `/invite`.
- **Security Headers:** `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and `Content-Security-Policy` (`frame-ancestors 'none'`, `connect-src 'self' https://*.supabase.co wss://*.supabase.co`, `fonts.googleapis.com`, `fonts.gstatic.com`).

## 3. Environment Variables in Vercel
In **Vercel Project -> Settings -> Environment Variables**, add:
- `VITE_SUPABASE_URL` = `https://<your-project-ref>.supabase.co`
- `VITE_SUPABASE_PUBLISHABLE_KEY` = `<your-supabase-publishable-key>`

## 4. Supabase Authentication & Redirect Allowlist
Once Vercel assigns your production URL (e.g., `https://your-taskflow-app.vercel.app`), update **Supabase Dashboard -> Authentication -> URL Configuration**:
- **Site URL:** `https://your-taskflow-app.vercel.app`
- **Redirect URLs (exact paths, avoid broad wildcards):**
  - `https://your-taskflow-app.vercel.app/auth/callback`
  - `https://your-taskflow-app.vercel.app/reset-password`
  - `https://your-taskflow-app.vercel.app/invite`
  - `https://your-taskflow-app.vercel.app/accept-invitation`
  - (Keep `http://localhost:5173/**` if local development remains active.)
- **Email Confirmation:** Keep **Confirm email** enabled. Note that Supabase's built-in email service has strict hourly rate limits; configure custom SMTP in Supabase Auth settings for higher-volume production use.

## 5. Realtime Configuration (Optional / Recommended)
- `NotificationContext` subscribes to `postgres_changes` on `public.notifications`.
- If live push updates are desired without manual refresh, ensure `public.notifications` is included in the `supabase_realtime` publication in **Supabase Dashboard -> Database -> Publications**. If disabled, TaskFlow automatically falls back to manual refresh and in-app `dataEvents`.

## 6. Post-Deployment Smoke Test Checklist
1. Open `https://your-taskflow-app.vercel.app` and verify HTTPS + landing page load.
2. Refresh directly on `/login`, `/app/dashboard`, and `/not-found-test` (confirm 404 page renders).
3. Register a new account, confirm email link redirects to your deployed `/auth/callback`, and log in.
4. Test Personal Task & Project CRUD, Team creation & invitation link acceptance, Kanban drag-and-drop, Calendar scheduling, Notifications, Analytics CSV export, and Light/Dark theme switching.
