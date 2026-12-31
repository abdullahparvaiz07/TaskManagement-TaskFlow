import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { mapInvitationRow } from '../utils/dataMappers'

const SAFE_INVITATION_COLUMNS =
  'id, team_id, invited_email, role, invited_by, status, expires_at, accepted_at, created_at'

export function toFriendlyInvitationError(
  error,
  fallback = 'Unable to complete invitation operation.'
) {
  if (!error) return fallback
  const code = String(error.code || '')
  const msg = (error.message || '').toLowerCase()

  if (code === '23505') {
    return 'A pending invitation already exists for this email address in this team.'
  }
  if (code === '42501') {
    return error.message || 'You do not have permission to manage invitations for this team.'
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Network error. Please check your connection and try again.'
  }
  return error.message || fallback
}

export async function getTeamInvitations(teamId) {
  if (!isSupabaseConfigured || !supabase || !teamId) return []

  const { data, error } = await supabase
    .from('team_invitations')
    .select(SAFE_INVITATION_COLUMNS)
    .eq('team_id', teamId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data || []).map(mapInvitationRow)
}

/**
 * Creates a cryptographically secure invitation via create_team_invitation RPC.
 * Returns { invitationId, token, expiresAt } once; token is never stored in DB.
 */
export async function createTeamInvitation({
  teamId,
  email,
  role = 'member',
  expiresInDays = 7,
}) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase.rpc('create_team_invitation', {
    p_team_id: teamId,
    p_invited_email: email.trim().toLowerCase(),
    p_role: role,
    p_expires_in_days: expiresInDays,
  })

  if (error) throw error
  const row = Array.isArray(data) ? data[0] : data
  if (!row?.token) {
    throw new Error('Invitation created, but token was not returned.')
  }

  return {
    invitationId: row.invitation_id,
    token: row.token,
    expiresAt: row.expires_at,
  }
}

export async function revokeTeamInvitation(invitationId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { error } = await supabase.rpc('revoke_team_invitation', {
    p_invitation_id: invitationId,
  })

  if (error) throw error
}
