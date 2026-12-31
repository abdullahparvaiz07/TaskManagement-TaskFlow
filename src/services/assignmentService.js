import { isSupabaseConfigured, supabase } from '../lib/supabase'

/**
 * Manages task_assignees rows for team tasks.
 * Note: Supabase RLS restricts INSERT/DELETE on task_assignees to team owners and admins.
 */

export async function getTaskAssignees(taskId) {
  if (!isSupabaseConfigured || !supabase || !taskId) return []

  const { data, error } = await supabase
    .from('task_assignees')
    .select('id, task_id, user_id, assigned_by, assigned_at')
    .eq('task_id', taskId)

  if (error) throw error
  return data || []
}

export async function assignTeamMember(taskId, targetUserId, assignedByUserId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { data, error } = await supabase
    .from('task_assignees')
    .insert({
      task_id: taskId,
      user_id: targetUserId,
      assigned_by: assignedByUserId,
    })
    .select('id, task_id, user_id')
    .single()

  if (error) throw error
  return data
}

export async function removeTaskAssignee(taskId, targetUserId) {
  if (!isSupabaseConfigured || !supabase) {
    throw new Error('Supabase client is not configured.')
  }

  const { error } = await supabase
    .from('task_assignees')
    .delete()
    .eq('task_id', taskId)
    .eq('user_id', targetUserId)

  if (error) throw error
}

/**
 * Synchronizes a task's assignee list using sequential add/remove operations.
 * Reports exact added, removed, and failed user IDs without claiming atomicity.
 */
export async function syncTaskAssignees({
  taskId,
  currentAssigneeIds = [],
  nextAssigneeIds = [],
  assignedByUserId,
}) {
  const currentSet = new Set(currentAssigneeIds.filter(Boolean))
  const nextSet = new Set(nextAssigneeIds.filter(Boolean))

  const toAdd = Array.from(nextSet).filter((id) => !currentSet.has(id))
  const toRemove = Array.from(currentSet).filter((id) => !nextSet.has(id))

  const failedUserIds = []

  for (const uid of toAdd) {
    try {
      await assignTeamMember(taskId, uid, assignedByUserId)
    } catch {
      failedUserIds.push(uid)
    }
  }

  for (const uid of toRemove) {
    try {
      await removeTaskAssignee(taskId, uid)
    } catch {
      failedUserIds.push(uid)
    }
  }

  return {
    addedCount: toAdd.length - failedUserIds.filter((id) => toAdd.includes(id)).length,
    removedCount: toRemove.length - failedUserIds.filter((id) => toRemove.includes(id)).length,
    failedUserIds,
  }
}
