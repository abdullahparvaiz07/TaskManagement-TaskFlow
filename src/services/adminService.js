import { isSupabaseConfigured, supabase } from '../lib/supabase'

function assertReady() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }
}

export function toFriendlyAdminError(error, fallback = 'Unable to complete admin operation.') {
  if (!error) return fallback
  const code = String(error.code || '')
  const msg = String(error.message || '').toLowerCase()

  if (code === 'PGRST301' || error.status === 401 || msg.includes('jwt expired')) {
    return 'Your session has expired. Please sign in again.'
  }
  if (code === '42501') {
    return error.message || 'Administrator authorization is required for this action.'
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Network error. Please check your connection and try again.'
  }
  return error.message || fallback
}

/**
 * Fetches system-wide records authorized exclusively by PostgreSQL RLS
 * (`public.is_system_admin()`). Ordinary users only receive their own scoped rows
 * from RLS, and AdminRoute restricts this view to verified system admins.
 */
export async function fetchAdminSystemOverview() {
  assertReady()

  const [profilesRes, teamsRes, membersRes, projectsRes, tasksRes, logsRes] = await Promise.all([
    supabase
      .from('profiles')
      .select('id, full_name, email, role_title, avatar_color, is_system_admin, created_at')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('teams')
      .select('id, name, description, created_by, created_at')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('team_members')
      .select('team_id, user_id, role')
      .limit(1000),
    supabase
      .from('projects')
      .select('id, name, description, color, is_personal, owner_id, team_id, created_at')
      .order('created_at', { ascending: false })
      .limit(200),
    supabase
      .from('tasks')
      .select('id, title, status, priority, is_personal, owner_id, team_id, project_id, due_date, created_at')
      .order('created_at', { ascending: false })
      .limit(300),
    supabase
      .from('activity_logs')
      .select('id, actor_id, team_id, task_id, action, target, created_at')
      .order('created_at', { ascending: false })
      .limit(100),
  ])

  const firstError =
    profilesRes.error ||
    teamsRes.error ||
    membersRes.error ||
    projectsRes.error ||
    tasksRes.error ||
    logsRes.error

  if (firstError) throw firstError

  const profiles = profilesRes.data || []
  const teams = teamsRes.data || []
  const members = membersRes.data || []
  const projects = projectsRes.data || []
  const tasks = tasksRes.data || []
  const activityLogs = logsRes.data || []

  const memberCountByTeam = new Map()
  for (const row of members) {
    memberCountByTeam.set(row.team_id, (memberCountByTeam.get(row.team_id) || 0) + 1)
  }

  const profileById = new Map(profiles.map((p) => [p.id, p]))
  const teamById = new Map(teams.map((t) => [t.id, t]))

  return {
    profiles,
    teams: teams.map((t) => ({
      ...t,
      memberCount: memberCountByTeam.get(t.id) || 0,
      creatorName: profileById.get(t.created_by)?.full_name || 'Unknown',
    })),
    projects: projects.map((p) => ({
      ...p,
      ownerName: profileById.get(p.owner_id)?.full_name || 'Unknown',
      teamName: p.team_id ? teamById.get(p.team_id)?.name || 'Team' : 'Personal',
    })),
    tasks: tasks.map((t) => ({
      ...t,
      ownerName: profileById.get(t.owner_id)?.full_name || 'Unknown',
      teamName: t.team_id ? teamById.get(t.team_id)?.name || 'Team' : 'Personal',
    })),
    activityLogs: activityLogs.map((log) => ({
      ...log,
      actorName: profileById.get(log.actor_id)?.full_name || 'System',
      teamName: log.team_id ? teamById.get(log.team_id)?.name || 'Team' : 'Personal',
    })),
  }
}

export async function adminDeleteTeam(teamId) {
  assertReady()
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

export async function adminDeleteProject(projectId) {
  assertReady()
  const { data, error } = await supabase
    .from('projects')
    .delete()
    .eq('id', projectId)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('Project could not be deleted or no longer exists.')
  }
  return data[0].id
}

export async function adminDeleteTask(taskId) {
  assertReady()
  const { data, error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('Task could not be deleted or no longer exists.')
  }
  return data[0].id
}

export async function adminUpdateTaskStatus(taskId, status) {
  assertReady()
  const { data, error } = await supabase
    .from('tasks')
    .update({ status })
    .eq('id', taskId)
    .select('id, status')
    .single()

  if (error) throw error
  return data
}
