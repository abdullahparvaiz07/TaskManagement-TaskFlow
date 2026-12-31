import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL?.trim()
// Support Supabase's newer publishable key as well as the legacy anon key.
const supabasePublicKey = (
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || import.meta.env.VITE_SUPABASE_ANON_KEY
)?.trim()

const isPlaceholder = (value) =>
  !value ||
  value.includes('your-project-id') ||
  value.includes('your-supabase-publishable-key') ||
  value.includes('your-supabase-anon-public-key')

const isValidHttpUrl = (value) => {
  try {
    const parsed = new URL(value)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
  } catch {
    return false
  }
}

// Guard against accidentally placing a server-only secret key in client env vars.
const isSecretKey = (value) => value?.startsWith('sb_secret_')

/**
 * True only when a valid Supabase URL and non-placeholder public key are present.
 * Prevents the app from crashing or initializing with invalid placeholders.
 */
export const isSupabaseConfigured = Boolean(
  !isPlaceholder(supabaseUrl) &&
    isValidHttpUrl(supabaseUrl) &&
    !isPlaceholder(supabasePublicKey) &&
    !isSecretKey(supabasePublicKey)
)

if (isSecretKey(supabasePublicKey) && import.meta.env.DEV) {
  console.error(
    '[TaskFlow] Refusing to initialize Supabase with a secret key. ' +
      'Use only your publishable key (VITE_SUPABASE_PUBLISHABLE_KEY) or legacy anon key (VITE_SUPABASE_ANON_KEY).'
  )
}

if (!isSupabaseConfigured && !isSecretKey(supabasePublicKey) && import.meta.env.DEV) {
  console.info(
    '[TaskFlow] Supabase credentials are not configured yet. ' +
      'Copy .env.example to .env and add your project URL and publishable/anon key when ready for Phase 2.'
  )
}

/**
 * Shared Supabase client instance (null when unconfigured).
 * Only uses the public publishable/anon key — never use a secret or service_role key.
 */
export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabasePublicKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        // AuthCallbackPage handles code exchange & OTP verification explicitly to avoid double consumption
        detectSessionInUrl: false,
      },
    })
  : null
