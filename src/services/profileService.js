import { isSupabaseConfigured, supabase } from '../lib/supabase'

const ALLOWED_PROFILE_FIELDS = ['full_name', 'role_title', 'avatar_color', 'timezone']
const BASE_PROFILE_COLUMNS = 'id, full_name, email, role_title, avatar_color, timezone, created_at, updated_at'
const FULL_PROFILE_COLUMNS = `${BASE_PROFILE_COLUMNS}, is_system_admin`

function isMissingAdminColumnError(error) {
  if (!error) return false
  const code = String(error.code || '')
  const msg = String(error.message || '').toLowerCase()
  return code === '42703' || msg.includes('is_system_admin')
}

function normalizeProfileRow(row) {
  if (!row) return null
  return {
    ...row,
    is_system_admin: Boolean(row.is_system_admin),
  }
}

export function computeInitials(fullName, email) {
  const source = fullName?.trim() || email?.split('@')[0] || 'U'
  const parts = source.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return source.slice(0, 2).toUpperCase()
}

/**
 * Fetches only the authenticated user's profile.
 * If missing, invokes ensure_profile() RPC to backfill securely from auth.users.
 * Gracefully falls back to pre-0006 columns if migration 0006 is not yet applied.
 */
export async function getOrEnsureProfile(userId) {
  if (!isSupabaseConfigured || !supabase || !userId) return null

  let { data, error } = await supabase
    .from('profiles')
    .select(FULL_PROFILE_COLUMNS)
    .eq('id', userId)
    .maybeSingle()

  if (error && isMissingAdminColumnError(error)) {
    const fallback = await supabase
      .from('profiles')
      .select(BASE_PROFILE_COLUMNS)
      .eq('id', userId)
      .maybeSingle()
    data = fallback.data
    error = fallback.error
  }

  if (error) throw error
  if (data) return normalizeProfileRow(data)

  const { data: recovered, error: rpcError } = await supabase.rpc('ensure_profile')
  if (rpcError) throw rpcError
  return normalizeProfileRow(recovered)
}

/**
 * Updates only database-permitted profile fields for the authenticated user.
 * Protected fields (including is_system_admin) are never sent or writable here.
 */
export async function updateOwnProfile(userId, updates) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    throw new Error('Authentication is required to update your profile.')
  }

  const sanitized = {}
  for (const key of ALLOWED_PROFILE_FIELDS) {
    if (typeof updates[key] === 'string') {
      sanitized[key] = updates[key].trim()
    }
  }

  let { data, error } = await supabase
    .from('profiles')
    .update(sanitized)
    .eq('id', userId)
    .select(FULL_PROFILE_COLUMNS)
    .single()

  if (error && isMissingAdminColumnError(error)) {
    const fallback = await supabase
      .from('profiles')
      .update(sanitized)
      .eq('id', userId)
      .select(BASE_PROFILE_COLUMNS)
      .single()
    data = fallback.data
    error = fallback.error
  }

  if (error) throw error
  return normalizeProfileRow(data)
}
