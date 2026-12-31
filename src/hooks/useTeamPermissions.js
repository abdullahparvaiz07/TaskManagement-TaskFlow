import { useMemo } from 'react'
import {
  canAssignTeamTasks,
  canChangeMemberRole,
  canCreateTeamTask,
  canDeleteComment,
  canDeleteTeam,
  canDeleteTeamTask,
  canEditFullTeamTask,
  canEditTeam,
  canInviteRole,
  canManageInvitations,
  canManageTeamProjects,
  canRemoveMember,
  canUpdateTeamTaskStatus,
} from '../utils/teamPermissions'
import { useAuth } from './useAuth'

export function useTeamPermissions(role) {
  const { user, isSystemAdmin } = useAuth()
  const currentUserId = user?.id || null
  const effectiveRole = isSystemAdmin ? 'owner' : role

  return useMemo(
    () => ({
      role,
      effectiveRole,
      isSystemAdmin,
      currentUserId,
      canEditTeam: canEditTeam(effectiveRole),
      canDeleteTeam: canDeleteTeam(effectiveRole),
      canManageInvitations: canManageInvitations(effectiveRole),
      canInviteRole: (targetRole) => canInviteRole(effectiveRole, targetRole),
      canChangeMemberRole: (targetRole, ownerCount) =>
        canChangeMemberRole(effectiveRole, targetRole, ownerCount),
      canRemoveMember: (targetUserId, targetRole, ownerCount) =>
        canRemoveMember(effectiveRole, targetUserId, targetRole, currentUserId, ownerCount),
      canManageTeamProjects: canManageTeamProjects(effectiveRole),
      canCreateTeamTask: canCreateTeamTask(effectiveRole),
      canEditFullTeamTask: (taskOwnerId) =>
        canEditFullTeamTask(effectiveRole, taskOwnerId, currentUserId),
      canUpdateTeamTaskStatus: (task) =>
        canUpdateTeamTaskStatus(effectiveRole, task, currentUserId),
      canDeleteTeamTask: (taskOwnerId) =>
        canDeleteTeamTask(effectiveRole, taskOwnerId, currentUserId),
      canAssignTeamTasks: canAssignTeamTasks(effectiveRole),
      canDeleteComment: (commentAuthorId) =>
        canDeleteComment(effectiveRole, commentAuthorId, currentUserId),
    }),
    [role, effectiveRole, isSystemAdmin, currentUserId]
  )
}
