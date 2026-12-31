import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { mapNotificationRow } from '../utils/dataMappers'
import { getPersonalTaskById, getTeamTaskById } from './taskService'

const NOTIFICATION_COLUMNS =
  'id, user_id, title, message, type, related_task_id, is_read, created_at'

function assertReady(userId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }
  if (!userId) {
    throw new Error('Authentication is required to access notifications.')
  }
}

export function toFriendlyNotificationError(
  error,
  fallback = 'Unable to complete notification operation.'
) {
  if (!error) return fallback
  const code = String(error.code || '')
  const msg = (error.message || '').toLowerCase()

  if (code === 'PGRST301' || error.status === 401 || msg.includes('jwt expired')) {
    return 'Your session has expired. Please sign in again.'
  }
  if (code === '42501') {
    return 'You do not have permission to access this notification.'
  }
  if (msg.includes('failed to fetch') || msg.includes('network')) {
    return 'Network error. Please check your connection and try again.'
  }
  return error.message || fallback
}

export async function getNotifications({
  userId,
  unreadOnly = false,
  typeFilter = 'all',
  page = 1,
  pageSize = 20,
}) {
  assertReady(userId)

  const safePage = Math.max(1, page)
  const from = (safePage - 1) * pageSize
  const to = from + pageSize - 1

  let query = supabase
    .from('notifications')
    .select(NOTIFICATION_COLUMNS, { count: 'exact' })
    .eq('user_id', userId)

  if (unreadOnly) {
    query = query.eq('is_read', false)
  }

  if (typeFilter && typeFilter !== 'all') {
    query = query.eq('type', typeFilter)
  }

  const { data, error, count } = await query
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .range(from, to)

  if (error) throw error

  const totalCount = typeof count === 'number' ? count : (data || []).length
  const totalPages = Math.max(1, Math.ceil(totalCount / pageSize))

  return {
    notifications: (data || []).map(mapNotificationRow),
    totalCount,
    page: safePage,
    pageSize,
    totalPages,
  }
}

export async function getNotificationById(userId, notificationId) {
  assertReady(userId)

  const { data, error } = await supabase
    .from('notifications')
    .select(NOTIFICATION_COLUMNS)
    .eq('id', notificationId)
    .eq('user_id', userId)
    .single()

  if (error) throw error
  return mapNotificationRow(data)
}

export async function getUnreadNotificationCount(userId) {
  assertReady(userId)

  const { count, error } = await supabase
    .from('notifications')
    .select('id', { count: 'exact', head: true })
    .eq('user_id', userId)
    .eq('is_read', false)

  if (error) throw error
  return typeof count === 'number' ? count : 0
}

export async function markNotificationAsRead(userId, notificationId) {
  assertReady(userId)

  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', userId)
    .select(NOTIFICATION_COLUMNS)
    .single()

  if (error) throw error
  return mapNotificationRow(data)
}

export async function markNotificationAsUnread(userId, notificationId) {
  assertReady(userId)

  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: false })
    .eq('id', notificationId)
    .eq('user_id', userId)
    .select(NOTIFICATION_COLUMNS)
    .single()

  if (error) throw error
  return mapNotificationRow(data)
}

export async function markAllNotificationsAsRead(userId) {
  assertReady(userId)

  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false)

  if (error) throw error
}

/**
 * Resolves a notification's related_task_id under existing RLS policies.
 * Returns null if the task was deleted or the user lost access.
 */
export async function resolveNotificationTask(userId, relatedTaskId) {
  if (!userId || !relatedTaskId) return null

  try {
    return await getTeamTaskById(relatedTaskId)
  } catch {
    try {
      return await getPersonalTaskById(userId, relatedTaskId)
    } catch {
      return null
    }
  }
}
