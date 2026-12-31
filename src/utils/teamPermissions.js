/**
 * UI permission helpers mirroring TaskFlow's PostgreSQL RLS policies & triggers.
 * NOTE: These are for UX only; Supabase RLS and database triggers enforce real security.
 */

export function canEditTeam(role) {
  return role === 'owner' || role === 'admin'
}

export function canDeleteTeam(role) {
  return role === 'owner'
}

export function canManageInvitations(role) {
  return role === 'owner' || role === 'admin'
}

export function canInviteRole(actorRole, targetRole) {
  if (actorRole === 'owner') return targetRole === 'admin' || targetRole === 'member'
  if (actorRole === 'admin') return targetRole === 'member'
  return false
}

export function canChangeMemberRole(actorRole, targetMemberRole, ownerCount) {
  if (actorRole !== 'owner') return false
  if (targetMemberRole === 'owner' && ownerCount <= 1) return false
  return true
}

export function canRemoveMember(actorRole, targetUserId, targetRole, currentUserId, ownerCount) {
  const isSelf = targetUserId === currentUserId
  if (targetRole === 'owner' && ownerCount <= 1) return false
  if (isSelf) return true
  if (actorRole === 'owner') return true
  if (actorRole === 'admin') return targetRole !== 'owner'
  return false
}

export function canManageTeamProjects(role) {
  return role === 'owner' || role === 'admin'
}

export function canCreateTeamTask(role) {
  return role === 'owner' || role === 'admin' || role === 'member'
}

export function canEditFullTeamTask(role, taskOwnerId, currentUserId) {
  if (role === 'owner' || role === 'admin') return true
  return Boolean(currentUserId && taskOwnerId === currentUserId)
}

export function canUpdateTeamTaskStatus(role, task, currentUserId) {
  if (canEditFullTeamTask(role, task?.ownerId, currentUserId)) return true
  return Boolean(
    currentUserId &&
      Array.isArray(task?.assigneeIds) &&
      task.assigneeIds.includes(currentUserId)
  )
}

export function canDeleteTeamTask(role, taskOwnerId, currentUserId) {
  if (role === 'owner' || role === 'admin') return true
  return Boolean(currentUserId && taskOwnerId === currentUserId)
}

export function canAssignTeamTasks(role) {
  return role === 'owner' || role === 'admin'
}

export function canDeleteComment(role, commentAuthorId, currentUserId) {
  if (role === 'owner' || role === 'admin') return true
  return Boolean(currentUserId && commentAuthorId === currentUserId)
}
