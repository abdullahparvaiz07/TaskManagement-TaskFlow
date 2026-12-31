import { isSupabaseConfigured, supabase } from '../lib/supabase'

const ALLOWED_REDIRECT_PREFIXES = [
  '/app',
  '/app/dashboard',
  '/app/tasks',
  '/app/kanban',
  '/app/calendar',
  '/app/teams',
  '/app/projects',
  '/app/notifications',
  '/app/analytics',
  '/app/profile',
  '/app/settings',
  '/app/admin',
  '/invite',
  '/accept-invitation',
]

const AUTH_LOOP_PREFIXES = [
  '/login',
  '/register',
  '/forgot-password',
  '/verify-email',
  '/auth/callback',
  '/reset-password',
]

const SUPPORTED_OTP_TYPES = ['signup', 'email', 'recovery', 'invite', 'email_change']

/**
 * Validates a redirect destination to prevent open-redirect vulnerabilities
 * and authentication redirect loops.
 */
export function getSafeRedirectPath(candidate, fallback = '/app/dashboard') {
  if (!candidate || typeof candidate !== 'string') return fallback

  const trimmed = candidate.trim()
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback
  }

  // Reject unsafe encoded slashes or backslashes
  const lower = trimmed.toLowerCase()
  if (lower.includes('%2f') || lower.includes('%5c') || lower.includes('javascript:')) {
    return fallback
  }

  try {
    const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:5173'
    const parsed = new URL(trimmed, origin)
    if (parsed.origin !== origin) return fallback

    const pathname = parsed.pathname
    if (AUTH_LOOP_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`))) {
      return fallback
    }

    const isAllowed = ALLOWED_REDIRECT_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
    if (!isAllowed) return fallback

    return `${pathname}${parsed.search}${parsed.hash}`
  } catch {
    return fallback
  }
}

export function maskEmail(email) {
  if (!email || !email.includes('@')) return 'your email address'
  const [local, domain] = email.split('@')
  if (local.length <= 2) return `${local[0] || '*'}***@${domain}`
  return `${local.slice(0, 2)}${'*'.repeat(Math.min(5, local.length - 2))}@${domain}`
}

function assertSupabaseReady() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error(
      'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.'
    )
  }
}

export async function signUpWithEmail({ fullName, email, password }) {
  assertSupabaseReady()
  const redirectTo = `${window.location.origin}/auth/callback`
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: {
      emailRedirectTo: redirectTo,
      data: {
        full_name: fullName.trim(),
      },
    },
  })
  if (error) throw error
  return data
}

export async function signInWithEmail({ email, password }) {
  assertSupabaseReady()
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  })
  if (error) throw error
  return data
}

export async function signOutCurrentUser() {
  if (!isSupabaseConfigured || !supabase) return
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

export async function resendConfirmationEmail(email) {
  assertSupabaseReady()
  const { error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
    options: {
      emailRedirectTo: `${window.location.origin}/auth/callback`,
    },
  })
  if (error) throw error
}

export async function sendPasswordResetEmail(email) {
  assertSupabaseReady()
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
    redirectTo: `${window.location.origin}/auth/callback?type=recovery`,
  })
  if (error) throw error
}

export async function updateCurrentUserPassword(newPassword) {
  assertSupabaseReady()
  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  })
  if (error) throw error
  return data
}

export async function exchangeAuthCode(code) {
  assertSupabaseReady()
  const { data, error } = await supabase.auth.exchangeCodeForSession(code)
  if (error) throw error
  return data
}

export async function verifyEmailOtp({ tokenHash, type }) {
  assertSupabaseReady()
  if (!SUPPORTED_OTP_TYPES.includes(type)) {
    throw new Error('Unsupported verification link type.')
  }
  const { data, error } = await supabase.auth.verifyOtp({
    token_hash: tokenHash,
    type,
  })
  if (error) throw error
  return data
}

export async function acceptTeamInvitationRpc(token) {
  assertSupabaseReady()
  const { data, error } = await supabase.rpc('accept_team_invitation', {
    p_token: token,
  })
  if (error) throw error
  return data
}
