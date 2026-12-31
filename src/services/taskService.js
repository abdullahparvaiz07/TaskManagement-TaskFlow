import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { mapTaskRow } from '../utils/dataMappers'
import { getTodayInTimezone } from '../utils/dateUtils'

const TASK_SELECT_COLUMNS =
  'id, title, description, status, priority, is_personal, owner_id, team_id, project_id, due_date, completed_at, kanban_order, created_at, updated_at, task_assignees(user_id)'

const PERSONAL_TASK_COLUMNS =
  'id, title, description, status, priority, is_personal, owner_id, team_id, project_id, due_date, completed_at, kanban_order, created_at, updated_at'

const PAGE_SIZE = 1000

function assertReady(userId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }
  if (!userId) {
    throw new Error('You must be signed in to manage personal tasks.')
  }
}

function escapePostgrestSearch(value) {
  return value.replace(/[%_(),]/g, ' ').trim()
}

export function toFriendlyTaskError(error, fallback = 'Unable to complete task operation.') {
  if (!error) return fallback
  const code = String(error.code || '')
  const msg = (error.message || '').toLowerCase()

  if (code === 'PGRST301' || error.status === 401 || msg.includes('jwt expired')) {
    return 'Your session has expired. Please sign in again.'
  }
  if (code === '42501') {
    return 'You do not have permission to perform this action.'
  }
  if (code === 'PGRST116') {
    return 'This task no longer exists or is no longer accessible.'
  }
  if (code === '23503') {
    return 'The selected project is invalid or no longer exists.'
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Network error. Please check your connection and try again.'
  }
  return error.message || fallback
}

/**
 * Phase 5 Dashboard read: fetches all RLS-authorized tasks using range pagination.
 */
export async function fetchAccessibleTasks() {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const allRows = []
  let from = 0

  while (true) {
    const to = from + PAGE_SIZE - 1
    const { data, error } = await supabase
      .from('tasks')
      .select(TASK_SELECT_COLUMNS)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true })
      .range(from, to)

    if (error) throw error

    const batch = data || []
    allRows.push(...batch)

    if (batch.length < PAGE_SIZE) {
      break
    }
    from += PAGE_SIZE
  }

  return allRows.map(mapTaskRow)
}

/**
 * Phase 6 Personal Tasks read: server-side search, filtering, sorting, and pagination.
 */
export async function getPersonalTasks({
  userId,
  search = '',
  status = 'all',
  priority = 'all',
  dueFilter = 'all',
  projectId = 'all',
  sortBy = 'newest',
  page = 1,
  pageSize = 20,
  timeZone,
}) {
  assertReady(userId)

  const todayIso = getTodayInTimezone(timeZone)
  const safePage = Math.max(1, page)
  const from = (safePage - 1) * pageSize
  const to = from + pageSize - 1

  let query = supabase
    .from('tasks')
    .select(PERSONAL_TASK_COLUMNS, { count: 'exact' })
    .eq('is_personal', true)
    .is('team_id', null)
    .eq('owner_id', userId)

  const cleanSearch = escapePostgrestSearch(search)
  if (cleanSearch) {
    query = query.or(`title.ilike.%${cleanSearch}%,description.ilike.%${cleanSearch}%`)
  }

  if (status !== 'all') {
    query = query.eq('status', status)
  }

  if (priority !== 'all') {
    query = query.eq('priority', priority)
  }

  if (dueFilter === 'overdue') {
    query = query.lt('due_date', todayIso).neq('status', 'completed')
  } else if (dueFilter === 'today') {
    query = query.eq('due_date', todayIso)
  } else if (dueFilter === 'upcoming') {
    query = query.gte('due_date', todayIso).neq('status', 'completed')
  } else if (dueFilter === 'no_due_date') {
    query = query.is('due_date', null)
  }

  if (projectId === 'none') {
    query = query.is('project_id', null)
  } else if (projectId !== 'all') {
    query = query.eq('project_id', projectId)
  }

  switch (sortBy) {
    case 'oldest':
      query = query.order('created_at', { ascending: true }).order('id', { ascending: true })
      break
    case 'due_date':
      query = query
        .order('due_date', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false })
      break
    case 'priority':
      // task_priority enum is declared ('low', 'medium', 'high', 'urgent'), so DESC = urgent first
      query = query.order('priority', { ascending: false }).order('created_at', { ascending: false })
      break
    case 'title':
      query = query.order('title', { ascending: true }).order('created_at', { ascending: false })
      break
    case 'updated':
      query = query.order('updated_at', { ascending: false }).order('id', { ascending: true })
      break
    case 'newest':
    default:
      query = query.order('created_at', { ascending: false }).order('id', { ascending: true })
      break
  }

  const { data, error, count } = await query.range(from, to)
  if (error) throw error

  const totalCount = typeof count === 'number' ? count : (data || []).length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))

  return {
    tasks: (data || []).map(mapTaskRow),
    totalCount,
    page: safePage,
    pageSize,
    totalPages,
  }
}

export async function getPersonalTaskById(userId, taskId) {
  assertReady(userId)

  const { data, error } = await supabase
    .from('tasks')
    .select(PERSONAL_TASK_COLUMNS)
    .eq('id', taskId)
    .eq('is_personal', true)
    .is('team_id', null)
    .eq('owner_id', userId)
    .single()

  if (error) throw error
  return mapTaskRow(data)
}

export async function createPersonalTask(userId, payload) {
  assertReady(userId)

  const insertRow = {
    title: payload.title.trim(),
    description: (payload.description || '').trim(),
    status: payload.status || 'todo',
    priority: payload.priority || 'medium',
    due_date: payload.dueDate ? payload.dueDate : null,
    project_id: payload.projectId ? payload.projectId : null,
    is_personal: true,
    team_id: null,
    owner_id: userId,
  }

  const { data, error } = await supabase
    .from('tasks')
    .insert(insertRow)
    .select(PERSONAL_TASK_COLUMNS)
    .single()

  if (error) throw error
  return mapTaskRow(data)
}

export async function updatePersonalTask(userId, taskId, updates) {
  assertReady(userId)

  const allowedUpdates = {}
  if (typeof updates.title === 'string') allowedUpdates.title = updates.title.trim()
  if (typeof updates.description === 'string') allowedUpdates.description = updates.description.trim()
  if (typeof updates.status === 'string') allowedUpdates.status = updates.status
  if (typeof updates.priority === 'string') allowedUpdates.priority = updates.priority
  if ('dueDate' in updates) allowedUpdates.due_date = updates.dueDate ? updates.dueDate : null
  if ('projectId' in updates) allowedUpdates.project_id = updates.projectId ? updates.projectId : null
  if (typeof updates.kanbanOrder === 'number') {
    allowedUpdates.kanban_order = Math.max(0, Math.floor(updates.kanbanOrder))
  }

  const { data, error } = await supabase
    .from('tasks')
    .update(allowedUpdates)
    .eq('id', taskId)
    .eq('is_personal', true)
    .is('team_id', null)
    .eq('owner_id', userId)
    .select(PERSONAL_TASK_COLUMNS)
    .single()

  if (error) throw error
  return mapTaskRow(data)
}

export async function deletePersonalTask(userId, taskId) {
  assertReady(userId)

  const { data, error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .eq('is_personal', true)
    .is('team_id', null)
    .eq('owner_id', userId)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('This task was already deleted or cannot be removed.')
  }
  return data[0].id
}

export async function completePersonalTask(userId, taskId) {
  return updatePersonalTask(userId, taskId, { status: 'completed' })
}

export async function reopenPersonalTask(userId, taskId) {
  return updatePersonalTask(userId, taskId, { status: 'todo' })
}

export async function bulkUpdatePersonalTasks(userId, taskIds, updates) {
  assertReady(userId)
  const uniqueIds = Array.from(new Set((taskIds || []).filter(Boolean)))
  if (uniqueIds.length === 0) return { succeededIds: [], failedIds: [] }

  const allowedUpdates = {}
  if (typeof updates.status === 'string') allowedUpdates.status = updates.status
  if (typeof updates.priority === 'string') allowedUpdates.priority = updates.priority

  const { data, error } = await supabase
    .from('tasks')
    .update(allowedUpdates)
    .in('id', uniqueIds)
    .eq('is_personal', true)
    .is('team_id', null)
    .eq('owner_id', userId)
    .select('id')

  if (error) throw error

  const succeededIds = (data || []).map((row) => row.id)
  const succeededSet = new Set(succeededIds)
  const failedIds = uniqueIds.filter((id) => !succeededSet.has(id))

  return { succeededIds, failedIds }
}

export async function bulkDeletePersonalTasks(userId, taskIds) {
  assertReady(userId)
  const uniqueIds = Array.from(new Set((taskIds || []).filter(Boolean)))
  if (uniqueIds.length === 0) return { succeededIds: [], failedIds: [] }

  const { data, error } = await supabase
    .from('tasks')
    .delete()
    .in('id', uniqueIds)
    .eq('is_personal', true)
    .is('team_id', null)
    .eq('owner_id', userId)
    .select('id')

  if (error) throw error

  const succeededIds = (data || []).map((row) => row.id)
  const succeededSet = new Set(succeededIds)
  const failedIds = uniqueIds.filter((id) => !succeededSet.has(id))

  return { succeededIds, failedIds }
}

// ----------------------------------------------------------------------------
// Phase 7: Team Task Operations
// ----------------------------------------------------------------------------

export async function getTeamTasks({
  userId,
  teamId = 'all',
  search = '',
  status = 'all',
  priority = 'all',
  dueFilter = 'all',
  projectId = 'all',
  assigneeFilter = 'all',
  sortBy = 'newest',
  page = 1,
  pageSize = 20,
  timeZone,
}) {
  assertReady(userId)

  const todayIso = getTodayInTimezone(timeZone)
  const safePage = Math.max(1, page)
  const from = (safePage - 1) * pageSize
  const to = from + pageSize - 1

  let query = supabase
    .from('tasks')
    .select(TASK_SELECT_COLUMNS, { count: 'exact' })
    .eq('is_personal', false)
    .not('team_id', 'is', null)

  if (teamId && teamId !== 'all') {
    query = query.eq('team_id', teamId)
  }

  const cleanSearch = escapePostgrestSearch(search)
  if (cleanSearch) {
    query = query.or(`title.ilike.%${cleanSearch}%,description.ilike.%${cleanSearch}%`)
  }

  if (status !== 'all') {
    query = query.eq('status', status)
  }

  if (priority !== 'all') {
    query = query.eq('priority', priority)
  }

  if (dueFilter === 'overdue') {
    query = query.lt('due_date', todayIso).neq('status', 'completed')
  } else if (dueFilter === 'today') {
    query = query.eq('due_date', todayIso)
  } else if (dueFilter === 'upcoming') {
    query = query.gte('due_date', todayIso).neq('status', 'completed')
  } else if (dueFilter === 'no_due_date') {
    query = query.is('due_date', null)
  }

  if (projectId === 'none') {
    query = query.is('project_id', null)
  } else if (projectId !== 'all') {
    query = query.eq('project_id', projectId)
  }

  // Note: assigneeFilter ('assigned_to_me' | 'unassigned') is applied when filtering on client
  // if needed, or we fetch page and also allow exact server filtering via task_assignees.
  switch (sortBy) {
    case 'oldest':
      query = query.order('created_at', { ascending: true }).order('id', { ascending: true })
      break
    case 'due_date':
      query = query
        .order('due_date', { ascending: true, nullsFirst: false })
        .order('created_at', { ascending: false })
      break
    case 'priority':
      query = query.order('priority', { ascending: false }).order('created_at', { ascending: false })
      break
    case 'title':
      query = query.order('title', { ascending: true }).order('created_at', { ascending: false })
      break
    case 'updated':
      query = query.order('updated_at', { ascending: false }).order('id', { ascending: true })
      break
    case 'newest':
    default:
      query = query.order('created_at', { ascending: false }).order('id', { ascending: true })
      break
  }

  const { data, error, count } = await query.range(from, to)
  if (error) throw error

  let mapped = (data || []).map(mapTaskRow)
  if (assigneeFilter === 'assigned_to_me') {
    mapped = mapped.filter((t) => t.assigneeIds.includes(userId))
  } else if (assigneeFilter === 'unassigned') {
    mapped = mapped.filter((t) => t.assigneeIds.length === 0)
  }

  const totalCount =
    assigneeFilter === 'all' && typeof count === 'number' ? count : mapped.length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))

  return {
    tasks: mapped,
    totalCount,
    page: safePage,
    pageSize,
    totalPages,
  }
}

export async function getTeamTaskById(taskId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('tasks')
    .select(TASK_SELECT_COLUMNS)
    .eq('id', taskId)
    .eq('is_personal', false)
    .single()

  if (error) throw error
  return mapTaskRow(data)
}

export async function createTeamTask(userId, payload) {
  assertReady(userId)

  const insertRow = {
    title: payload.title.trim(),
    description: (payload.description || '').trim(),
    status: payload.status || 'todo',
    priority: payload.priority || 'medium',
    due_date: payload.dueDate ? payload.dueDate : null,
    project_id: payload.projectId ? payload.projectId : null,
    is_personal: false,
    team_id: payload.teamId,
    owner_id: userId,
  }

  const { data, error } = await supabase
    .from('tasks')
    .insert(insertRow)
    .select(TASK_SELECT_COLUMNS)
    .single()

  if (error) throw error
  return mapTaskRow(data)
}

export async function updateTeamTask(taskId, updates) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const allowedUpdates = {}
  if (typeof updates.title === 'string') allowedUpdates.title = updates.title.trim()
  if (typeof updates.description === 'string') allowedUpdates.description = updates.description.trim()
  if (typeof updates.status === 'string') allowedUpdates.status = updates.status
  if (typeof updates.priority === 'string') allowedUpdates.priority = updates.priority
  if ('dueDate' in updates) allowedUpdates.due_date = updates.dueDate ? updates.dueDate : null
  if ('projectId' in updates) allowedUpdates.project_id = updates.projectId ? updates.projectId : null
  if (typeof updates.kanbanOrder === 'number') {
    allowedUpdates.kanban_order = Math.max(0, Math.floor(updates.kanbanOrder))
  }

  const { data, error } = await supabase
    .from('tasks')
    .update(allowedUpdates)
    .eq('id', taskId)
    .eq('is_personal', false)
    .select(TASK_SELECT_COLUMNS)
    .single()

  if (error) throw error
  return mapTaskRow(data)
}

export async function deleteTeamTask(taskId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('tasks')
    .delete()
    .eq('id', taskId)
    .eq('is_personal', false)
    .select('id')

  if (error) throw error
  if (!data || data.length === 0) {
    throw new Error('This team task was already deleted or you lack permission.')
  }
  return data[0].id
}

export async function completeTeamTask(taskId) {
  return updateTeamTask(taskId, { status: 'completed' })
}

export async function reopenTeamTask(taskId) {
  return updateTeamTask(taskId, { status: 'todo' })
}

export async function bulkUpdateTeamTasks(taskIds, updates) {
  const uniqueIds = Array.from(new Set((taskIds || []).filter(Boolean)))
  if (uniqueIds.length === 0) return { succeededIds: [], failedIds: [] }

  const succeededIds = []
  const failedIds = []

  // Execute per-task so partial authorization differences (e.g. creator vs assignee) are reported accurately
  for (const id of uniqueIds) {
    try {
      await updateTeamTask(id, updates)
      succeededIds.push(id)
    } catch {
      failedIds.push(id)
    }
  }

  return { succeededIds, failedIds }
}

export async function bulkDeleteTeamTasks(taskIds) {
  const uniqueIds = Array.from(new Set((taskIds || []).filter(Boolean)))
  if (uniqueIds.length === 0) return { succeededIds: [], failedIds: [] }

  const succeededIds = []
  const failedIds = []

  for (const id of uniqueIds) {
    try {
      await deleteTeamTask(id)
      succeededIds.push(id)
    } catch {
      failedIds.push(id)
    }
  }

  return { succeededIds, failedIds }
}

// ----------------------------------------------------------------------------
// Phase 8: Calendar Visible-Range & Undated Queries
// ----------------------------------------------------------------------------

function applyWorkspaceScope(query, workspaceFilter) {
  if (workspaceFilter === 'personal') {
    return query.eq('is_personal', true).is('team_id', null)
  }
  if (workspaceFilter === 'teams') {
    return query.eq('is_personal', false).not('team_id', 'is', null)
  }
  if (workspaceFilter && workspaceFilter !== 'all') {
    return query.eq('is_personal', false).eq('team_id', workspaceFilter)
  }
  return query
}

/**
 * Fetches RLS-authorized tasks with due_date inside [startDate, endDate] inclusive.
 * Uses range pagination to handle large datasets without exceeding API limits.
 */
export async function getTasksInDateRange({ startDate, endDate, workspaceFilter = 'all' }) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const allRows = []
  let from = 0

  while (true) {
    const to = from + PAGE_SIZE - 1
    let query = supabase
      .from('tasks')
      .select(TASK_SELECT_COLUMNS)
      .not('due_date', 'is', null)
      .gte('due_date', startDate)
      .lte('due_date', endDate)

    query = applyWorkspaceScope(query, workspaceFilter)
      .order('due_date', { ascending: true })
      .order('id', { ascending: true })
      .range(from, to)

    const { data, error } = await query
    if (error) throw error

    const batch = data || []
    allRows.push(...batch)

    if (batch.length < PAGE_SIZE) {
      break
    }
    from += PAGE_SIZE
  }

  return allRows.map(mapTaskRow)
}

/**
 * Fetches incomplete RLS-authorized tasks without a due date (due_date IS NULL).
 */
export async function getUndatedTasks({ workspaceFilter = 'all', limit = 50 } = {}) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  let query = supabase
    .from('tasks')
    .select(TASK_SELECT_COLUMNS)
    .is('due_date', null)
    .neq('status', 'completed')

  query = applyWorkspaceScope(query, workspaceFilter)
    .order('created_at', { ascending: false })
    .limit(limit)

  const { data, error } = await query
  if (error) throw error
  return (data || []).map(mapTaskRow)
}
