# TaskFlow — Authentication Guide (Phase 4)

This guide documents TaskFlow's real **Supabase Authentication** architecture, route protection, profile integration, invitation acceptance, Supabase Dashboard configuration, and manual testing instructions.

---

## 1. Authentication Architecture

TaskFlow uses `@supabase/supabase-js` with explicit **PKCE** flow (`flowType: 'pkce'`), `persistSession: true`, `autoRefreshToken: true`, and `detectSessionInUrl: false` in [src/lib/supabase.js](./src/lib/supabase.js).

> **Callback Strategy:** Disabling `detectSessionInUrl` ensures `AuthCallbackPage.jsx` is the single deterministic handler for `?code=...` (`exchangeCodeForSession`) and `?token_hash=...&type=...` (`verifyOtp`), preventing automatic client initialization from double-consuming single-use PKCE codes.

- **`src/services/authService.js`**: Encapsulates `signUp`, `signInWithPassword`, `signOut`, `resend`, `resetPasswordForEmail`, `updateUser`, `exchangeCodeForSession`, `verifyOtp`, `accept_team_invitation` RPC, and `getSafeRedirectPath()`.
- **`src/services/profileService.js`**: Queries only `public.profiles` for `auth.uid()`, recovers missing profiles via `ensure_profile()` RPC, and updates only permitted fields (`full_name`, `role_title`, `avatar_color`, `timezone`).
- **`src/context/AuthContext.jsx` & `src/hooks/useAuth.js`**:
  - Initializes session via `supabase.auth.getSession()`.
  - Subscribes to `supabase.auth.onAuthStateChange()` synchronously (zero `await` calls inside the callback to prevent lock deadlocks).
  - Loads `profile` in a separate `useEffect([user?.id])` with a request-ID guard so stale responses never overwrite a newer account's profile.
  - Clears `profile` immediately when `user?.id` changes or signs out.

---

## 2. Authentication Flows

### Registration (`/register` → `/verify-email`)
1. Validates `fullName`, `email`, `password`, `confirmPassword`, and `acceptTerms` using React Hook Form + Zod.
2. Calls `supabase.auth.signUp()` with `emailRedirectTo: ${origin}/auth/callback` and `options.data.full_name`.
3. `on_auth_user_created` database trigger creates the `public.profiles` row.
4. When email confirmation is required (`session === null`), redirects to `/verify-email` with masked email display and a 60-second resend cooldown.

### Callback Handling (`/auth/callback`)
- Supports **PKCE** (`?code=...` → `exchangeCodeForSession`) and **OTP token hash** (`?token_hash=...&type=...` → `verifyOtp` for `signup`, `email`, `recovery`, `invite`, `email_change`).
- Uses a module-level `inflightExchanges` `Map` so React `<StrictMode>` double-mounts await the exact same single exchange promise without leaving users stuck on a loading screen or double-consuming a code.
- Strips `code`, `token_hash`, `type`, and error params from the URL immediately via `window.history.replaceState`.
- Routes `type=recovery` to `/reset-password` with `setRecoveryActive(true, verifiedUserId)` (bound to that user's ID); routes normal verified sign-ins to `/invite` (if a pending invite token exists) or `/app/dashboard`.

### Login (`/login`)
- Calls `supabase.auth.signInWithPassword()`.
- Validates redirect destinations with `getSafeRedirectPath()` (allowlisted internal routes only; rejects external URLs, `//`, `\`, encoded slashes, and auth-loop paths).
- Handles `"Email not confirmed"` with a direct link to `/verify-email`.

### Password Recovery (`/forgot-password` → `/auth/callback?type=recovery` → `/reset-password`)
- `ForgotPasswordPage` calls `resetPasswordForEmail()` and always shows a generic confirmation message to prevent account enumeration.
- `AuthContext` binds `taskflow_recovery_user_id` in `sessionStorage` to the authenticated `user.id` across refreshes (and clears it on user switch or sign-out), blocking `/app/*` navigation in `ProtectedRoute` until password reset completes. (Note: this UI guard is not a substitute for database authorization.)
- `ResetPasswordPage` updates the password via `supabase.auth.updateUser({ password })`, clears recovery state, **signs the user out**, and redirects to `/login` so they authenticate cleanly with the new password.

### Team Invitation Acceptance (`/invite` & `/accept-invitation`)
- Captures `?token=...` into `sessionStorage` (`taskflow_pending_invite_token`) and immediately removes `?token=` from the URL.
- Requires an authenticated, email-verified user and an explicit **"Accept Invitation"** confirmation click before calling `supabase.rpc('accept_team_invitation', { p_token })`.
- Allows switching accounts if signed into the wrong email; clears the token on acceptance or cancellation.

---

## 3. Required Supabase Dashboard Settings

In your Supabase Dashboard → **Authentication**:

1. **Providers → Email:**
   - Enable **Email** provider.
   - Keep **Confirm email** enabled.
2. **URL Configuration:**
   - **Site URL:** `http://localhost:5173` (development) or your production domain (e.g., `https://taskflow.yourdomain.com`).
   - **Redirect URLs (Allowlist):**
     - `http://localhost:5173/auth/callback`
     - `http://localhost:5173/reset-password`
     - `https://your-production-domain.com/auth/callback`
     - `https://your-production-domain.com/reset-password`
3. **Email Templates (if using `token_hash` links instead of default PKCE):**
   - Default Supabase PKCE links redirect to `{{ .RedirectTo }}` with `?code=...` and work out of the box.
   - If you customize templates to use `{{ .SiteURL }}/auth/callback?token_hash={{ .TokenHash }}&type=signup` (or `type=recovery`), `AuthCallbackPage.jsx` supports `verifyOtp` automatically.

---

## 4. Security Considerations & Known Limitations

- **Built-in Supabase SMTP Rate Limits:** Supabase's default email service is rate-limited (typically a few emails per hour in development); configure a custom SMTP provider before production launch.
- **Demo Workspace Data:** Tasks, projects, teams, notifications, and analytics remain in client-side demo mode in Phase 4 (`AppDataContext` resets demo data on logout/account switch). Real Supabase CRUD for workspaces/tasks will be connected in Phase 5.
- **Cross-Browser Confirmation Links:** If a user opens a PKCE confirmation link in a *different* browser than the one where they signed up, PKCE code verifier storage will not match; they can sign in normally on `/login` once their email is confirmed, or use `token_hash` OTP email templates.

---

## 5. Manual Testing Checklist

1. **Registration & Verification:** Register a new account → verify redirect to `/verify-email` → test 60s resend cooldown → click confirmation link in inbox → verify redirect to `/app/dashboard`.
2. **Duplicate & Invalid Auth:** Register with existing email, sign in with wrong password, sign in before verifying email.
3. **Session Persistence & Protected Routes:** Refresh `/app/dashboard` (stays signed in); visit `/app/tasks` while signed out (redirects to `/login`); visit `/login` while signed in (redirects to `/app/dashboard`).
4. **Open Redirect Protection:** Navigate to `/login` with tampered `state.from = "https://evil.com"` or `"//evil.com"` → verify fallback to `/app/dashboard`.
5. **Password Recovery:** Submit `/forgot-password` → open recovery link → refresh `/reset-password` (remains in recovery) → try visiting `/app/dashboard` (blocked back to `/reset-password`) → update password → verify sign-out and login with new password.
6. **Profile & Account Switch:** Update `Full Name` / `Display Title` on `/app/profile`, refresh to confirm persistence in `public.profiles`, then sign out and sign in as a second test user to verify zero data leakage.
7. **Invitation Acceptance:** Visit `/invite?token=<valid_token>` → verify token disappears from URL → sign in as wrong email (blocked by RPC) → click **Switch Account** → sign in as invited email → click **Accept Invitation** → verify success and error on token reuse.
