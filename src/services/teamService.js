import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { mapTeamMemberRow, mapTeamMembershipRow, mapTeamProfileRow, mapTeamRow } from '../utils/dataMappers'

function assertReady(userId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }
  if (!userId) {
    throw new Error('Authentication is required.')
  }
}

export function toFriendlyTeamError(error, fallback = 'Unable to complete team operation.') {
  if (!error) return fallback
  const code = String(error.code || '')
  const msg = (error.message || '').toLowerCase()

  if (code === 'PGRST301' || error.status === 401 || msg.includes('jwt expired')) {
    return 'Your session has expired. Please sign in again.'
  }
  if (msg.includes('final team owner')) {
    return 'Cannot remove or demote the final team owner. Transfer ownership or delete the team instead.'
  }
  if (code === '42501') {
    return error.message || 'You do not have permission to perform this team action.'
  }
  if (code === 'PGRST116' || code === 'P0002') {
    return 'This team or membership record no longer exists.'
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Network error. Please check your connection and try again.'
  }
  return error.message || fallback
}

export async function fetchUserTeams(userId, { isSystemAdmin = false } = {}) {
  if (!isSupabaseConfigured || !supabase || !userId) {
    return []
  }

  const { data: memberships, error: memError } = await supabase
    .from('team_members')
    .select('team_id, role, joined_at, teams(id, name, description, created_by, created_at)')
    .eq('user_id', userId)
    .order('joined_at', { ascending: true })

  if (memError) throw memError
  const myTeams = (memberships || []).map(mapTeamMembershipRow).filter(Boolean)

  if (!isSystemAdmin) {
    return myTeams
  }

  const { data: allTeams, error: allError } = await supabase
    .from('teams')
    .select('id, name, description, created_by, created_at')
    .order('created_at', { ascending: true })

  if (allError) throw allError

  const membershipByTeamId = new Map(myTeams.map((t) => [t.id, t]))
  return (allTeams || []).map((row) => {
    const existing = membershipByTeamId.get(row.id)
    if (existing) return existing
    return mapTeamRow(row, 'owner')
  })
}

export async function getMyTeams(userId, options = {}) {
  assertReady(userId)
  return fetchUserTeams(userId, options)
}

export async function getTeamById(userId, teamId) {
  assertReady(userId)

  const { data, error } = await supabase
    .from('team_members')
    .select('role, teams(id, name, description, created_by, created_at, updated_at)')
    .eq('team_id', teamId)
    .eq('user_id', userId)
    .single()

  if (error) throw error
  if (!data?.teams) throw new Error('Team not found.')
  return mapTeamRow(data.teams, data.role)
}

export async function createTeam({ name, description = '' }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase.rpc('create_team', {
    p_name: name.trim(),
    p_description: (description || '').trim(),
  })

  if (error) throw error
  return mapTeamRow(data, 'owner')
}

export async function updateTeam(teamId, { name, description }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('teams')
    .update({
      name: name.trim(),
      description: (description || '').trim(),
    })
    .eq('id', teamId)
    .select('id, name, description, created_by, created_at, updated_at')
    .single()

  if (error) throw error
  return mapTeamRow(data)
}

export async function deleteTeam(teamId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('teams')
    .delete()
    .eq('id', teamId)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('Team could not be deleted or no longer exists.')
  }
  return data[0].id
}

export async function fetchTeamProfilesMap(teamIds = []) {
  const profilesById = new Map()
  if (!isSupabaseConfigured || !supabase || teamIds.length === 0) {
    return profilesById
  }

  const uniqueTeamIds = Array.from(new Set(teamIds.filter(Boolean)))
  const results = await Promise.all(
    uniqueTeamIds.map((teamId) =>
      supabase.rpc('get_team_profiles', { p_team_id: teamId })
    )
  )

  for (const { data, error } of results) {
    if (error) throw error
    for (const row of data || []) {
      if (row?.id && !profilesById.has(row.id)) {
        profilesById.set(row.id, mapTeamProfileRow(row))
      }
    }
  }

  return profilesById
}

export async function getTeamMembers(teamId) {
  if (!isSupabaseConfigured || !supabase || !teamId) {
    return []
  }

  const [{ data: members, error: memError }, profileMap] = await Promise.all([
    supabase
      .from('team_members')
      .select('id, team_id, user_id, role, joined_at')
      .eq('team_id', teamId)
      .order('joined_at', { ascending: true }),
    fetchTeamProfilesMap([teamId]),
  ])

  if (memError) throw memError
  return (members || []).map((row) => mapTeamMemberRow(row, profileMap))
}

export async function updateTeamMemberRole(teamId, targetUserId, nextRole) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('team_members')
    .update({ role: nextRole })
    .eq('team_id', teamId)
    .eq('user_id', targetUserId)
    .select('id, team_id, user_id, role, joined_at')
    .single()

  if (error) throw error
  return data
}

export async function removeTeamMember(teamId, targetUserId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('team_members')
    .delete()
    .eq('team_id', teamId)
    .eq('user_id', targetUserId)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('Member could not be removed or already left the team.')
  }
  return data[0].id
}

export async function leaveTeam(teamId, userId) {
  return removeTeamMember(teamId, userId)
}
