import { describe, expect, it } from 'vitest'
import {
  canAssignTeamTasks,
  canChangeMemberRole,
  canDeleteTeam,
  canEditFullTeamTask,
  canInviteRole,
  canRemoveMember,
  canUpdateTeamTaskStatus,
} from '../utils/teamPermissions'

describe('teamPermissions', () => {
  it('enforces owner, admin, and member role boundaries', () => {
    expect(canDeleteTeam('owner')).toBe(true)
    expect(canDeleteTeam('admin')).toBe(false)
    expect(canDeleteTeam('member')).toBe(false)

    expect(canInviteRole('owner', 'admin')).toBe(true)
    expect(canInviteRole('admin', 'member')).toBe(true)
    expect(canInviteRole('admin', 'admin')).toBe(false)
    expect(canInviteRole('member', 'member')).toBe(false)

    expect(canAssignTeamTasks('owner')).toBe(true)
    expect(canAssignTeamTasks('admin')).toBe(true)
    expect(canAssignTeamTasks('member')).toBe(false)
  })

  it('protects the final team owner from removal or demotion', () => {
    expect(canChangeMemberRole('owner', 'owner', 1)).toBe(false)
    expect(canChangeMemberRole('owner', 'owner', 2)).toBe(true)
    expect(canChangeMemberRole('admin', 'member', 1)).toBe(false)

    expect(canRemoveMember('owner', 'u1', 'owner', 'u1', 1)).toBe(false)
    expect(canRemoveMember('admin', 'u1', 'owner', 'u2', 1)).toBe(false)
    expect(canRemoveMember('member', 'u3', 'member', 'u3', 1)).toBe(true)
  })

  it('allows assigned members to update task status without full edit rights', () => {
    const task = { ownerId: 'u1', assigneeIds: ['u2'] }
    expect(canEditFullTeamTask('member', task.ownerId, 'u2')).toBe(false)
    expect(canUpdateTeamTaskStatus('member', task, 'u2')).toBe(true)
    expect(canUpdateTeamTaskStatus('member', task, 'u3')).toBe(false)
  })
})
