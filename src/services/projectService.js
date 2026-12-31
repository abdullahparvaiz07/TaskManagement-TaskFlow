import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { mapProjectRow } from '../utils/dataMappers'

const PROJECT_SELECT_COLUMNS =
  'id, is_personal, owner_id, team_id, name, description, status, color, deadline, created_at, updated_at'

function assertReady(userId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }
  if (!userId) {
    throw new Error('You must be signed in to manage personal projects.')
  }
}

export function toFriendlyProjectError(error, fallback = 'Unable to complete project operation.') {
  if (!error) return fallback
  const code = String(error.code || '')
  const msg = (error.message || '').toLowerCase()

  if (code === 'PGRST301' || error.status === 401 || msg.includes('jwt expired')) {
    return 'Your session has expired. Please sign in again.'
  }
  if (code === '42501') {
    return 'You do not have permission to modify this project.'
  }
  if (code === 'PGRST116') {
    return 'This project no longer exists or is no longer accessible.'
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Network error. Please check your connection and try again.'
  }
  return error.message || fallback
}

/**
 * Phase 5 Dashboard read: fetches all RLS-authorized personal and team projects.
 */
export async function fetchAccessibleProjects() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_SELECT_COLUMNS)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data || []).map(mapProjectRow)
}

export async function getPersonalProjects(userId) {
  assertReady(userId)

  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_SELECT_COLUMNS)
    .eq('is_personal', true)
    .is('team_id', null)
    .eq('owner_id', userId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data || []).map(mapProjectRow)
}

export async function getPersonalProjectById(userId, projectId) {
  assertReady(userId)

  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_SELECT_COLUMNS)
    .eq('id', projectId)
    .eq('is_personal', true)
    .is('team_id', null)
    .eq('owner_id', userId)
    .single()

  if (error) throw error
  return mapProjectRow(data)
}

export async function createPersonalProject(userId, payload) {
  assertReady(userId)

  const insertRow = {
    name: payload.name.trim(),
    description: (payload.description || '').trim(),
    status: payload.status || 'planning',
    color: payload.color || '#6366F1',
    deadline: payload.deadline ? payload.deadline : null,
    is_personal: true,
    team_id: null,
    owner_id: userId,
  }

  const { data, error } = await supabase
    .from('projects')
    .insert(insertRow)
    .select(PROJECT_SELECT_COLUMNS)
    .single()

  if (error) throw error
  return mapProjectRow(data)
}

export async function updatePersonalProject(userId, projectId, updates) {
  assertReady(userId)

  const allowedUpdates = {}
  if (typeof updates.name === 'string') allowedUpdates.name = updates.name.trim()
  if (typeof updates.description === 'string') allowedUpdates.description = updates.description.trim()
  if (typeof updates.status === 'string') allowedUpdates.status = updates.status
  if (typeof updates.color === 'string') allowedUpdates.color = updates.color
  if ('deadline' in updates) allowedUpdates.deadline = updates.deadline ? updates.deadline : null

  const { data, error } = await supabase
    .from('projects')
    .update(allowedUpdates)
    .eq('id', projectId)
    .eq('is_personal', true)
    .is('team_id', null)
    .eq('owner_id', userId)
    .select(PROJECT_SELECT_COLUMNS)
    .single()

  if (error) throw error
  return mapProjectRow(data)
}

/**
 * Deletes a personal project. PostgreSQL ON DELETE SET NULL clears tasks.project_id
 * while preserving the tasks and their owner_id.
 */
export async function deletePersonalProject(userId, projectId) {
  assertReady(userId)

  const { data, error } = await supabase
    .from('projects')
    .delete()
    .eq('id', projectId)
    .eq('is_personal', true)
    .is('team_id', null)
    .eq('owner_id', userId)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('This project was already deleted or cannot be removed.')
  }
  return data[0].id
}

// ----------------------------------------------------------------------------
// Phase 7: Team Project Operations
// ----------------------------------------------------------------------------

export async function getTeamProjects(teamId = null) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  let query = supabase
    .from('projects')
    .select(PROJECT_SELECT_COLUMNS)
    .eq('is_personal', false)
    .not('team_id', 'is', null)
    .order('created_at', { ascending: false })

  if (teamId && teamId !== 'all') {
    query = query.eq('team_id', teamId)
  }

  const { data, error } = await query
  if (error) throw error
  return (data || []).map(mapProjectRow)
}

export async function getTeamProjectById(projectId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('projects')
    .select(PROJECT_SELECT_COLUMNS)
    .eq('id', projectId)
    .eq('is_personal', false)
    .single()

  if (error) throw error
  return mapProjectRow(data)
}

export async function createTeamProject(userId, payload) {
  assertReady(userId)

  const insertRow = {
    name: payload.name.trim(),
    description: (payload.description || '').trim(),
    status: payload.status || 'planning',
    color: payload.color || '#6366F1',
    deadline: payload.deadline ? payload.deadline : null,
    is_personal: false,
    team_id: payload.teamId,
    owner_id: userId,
  }

  const { data, error } = await supabase
    .from('projects')
    .insert(insertRow)
    .select(PROJECT_SELECT_COLUMNS)
    .single()

  if (error) throw error
  return mapProjectRow(data)
}

export async function updateTeamProject(projectId, updates) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const allowedUpdates = {}
  if (typeof updates.name === 'string') allowedUpdates.name = updates.name.trim()
  if (typeof updates.description === 'string') allowedUpdates.description = updates.description.trim()
  if (typeof updates.status === 'string') allowedUpdates.status = updates.status
  if (typeof updates.color === 'string') allowedUpdates.color = updates.color
  if ('deadline' in updates) allowedUpdates.deadline = updates.deadline ? updates.deadline : null

  const { data, error } = await supabase
    .from('projects')
    .update(allowedUpdates)
    .eq('id', projectId)
    .eq('is_personal', false)
    .select(PROJECT_SELECT_COLUMNS)
    .single()

  if (error) throw error
  return mapProjectRow(data)
}

export async function deleteTeamProject(projectId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('projects')
    .delete()
    .eq('id', projectId)
    .eq('is_personal', false)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('This team project was already deleted or cannot be removed.')
  }
  return data[0].id
}
