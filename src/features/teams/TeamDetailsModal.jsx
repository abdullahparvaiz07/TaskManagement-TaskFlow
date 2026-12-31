import { useState } from 'react'
import { Folder, ListTodo, LogOut, Mail, Settings, Trash2, UserPlus, Users, XCircle } from 'lucide-react'
import { toast } from 'sonner'
import {
  Avatar,
  Badge,
  Button,
  ConfirmDialog,
  Modal,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
} from '../../components/common'
import { useInvitations } from '../../hooks/useInvitations'
import { useTeamMembers } from '../../hooks/useTeamMembers'
import { useTeamPermissions } from '../../hooks/useTeamPermissions'
import { useTeamProjects } from '../../hooks/useTeamProjects'
import { useTeamTasks } from '../../hooks/useTeamTasks'
import { formatShortDate } from '../../utils/dateUtils'

const ROLE_TONES = {
  owner: 'primary',
  admin: 'secondary',
  member: 'success',
}

const INV_TONES = {
  pending: 'warning',
  accepted: 'success',
  revoked: 'neutral',
  expired: 'danger',
}

export function TeamDetailsModal({
  team,
  open,
  onClose,
  onEditTeam,
  onDeleteTeam,
  onOpenInvite,
}) {
  const [activeTab, setActiveTab] = useState('members')
  const [removingMember, setRemovingMember] = useState(null)
  const [leaveConfirmOpen, setLeaveConfirmOpen] = useState(false)
  const [deleteTeamConfirmOpen, setDeleteTeamConfirmOpen] = useState(false)

  const perms = useTeamPermissions(team?.role)
  const {
    members,
    ownerCount,
    isLoading: membersLoading,
    error: membersError,
    isMutating: membersMutating,
    changeRole,
    removeMember,
    leaveTeam,
  } = useTeamMembers(open ? team?.id : null)

  const {
    invitations,
    isLoading: invLoading,
    isMutating: invMutating,
    revokeInvitation,
  } = useInvitations(open ? team?.id : null, team?.role)

  const { projects } = useTeamProjects(open && team?.id ? team.id : 'all')
  const { tasks } = useTeamTasks({ initialTeamId: team?.id || 'all', pageSize: 10 })

  if (!team) return null

  const teamProjects = projects.filter((p) => p.teamId === team.id)
  const teamTasks = tasks.filter((t) => t.teamId === team.id)

  const handleRoleChange = async (member, nextRole) => {
    if (nextRole === member.role) return
    try {
      await changeRole(member.userId, nextRole)
      toast.success(`Updated ${member.fullName}'s role to ${nextRole}`)
    } catch (err) {
      toast.error(err?.message || 'Unable to update role.')
    }
  }

  const handleConfirmRemove = async () => {
    if (!removingMember) return
    try {
      await removeMember(removingMember.userId)
      toast.success(`Removed ${removingMember.fullName} from team`)
    } catch (err) {
      toast.error(err?.message || 'Unable to remove member.')
    }
  }

  const handleConfirmLeave = async () => {
    try {
      await leaveTeam()
      toast.success(`Left ${team.name}`)
      onClose()
    } catch (err) {
      toast.error(err?.message || 'Unable to leave team.')
    }
  }

  const handleConfirmDeleteTeam = async () => {
    try {
      await onDeleteTeam(team.id)
      toast.success(`Deleted team "${team.name}"`)
      onClose()
    } catch (err) {
      toast.error(err?.message || 'Unable to delete team.')
    }
  }

  return (
    <>
      <Modal
        open={open}
        onClose={onClose}
        title={team.name}
        description={team.description || 'Collaborative team workspace'}
        size="xl"
      >
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <Tabs
              activeTab={activeTab}
              onChange={setActiveTab}
              tabs={[
                { value: 'members', label: 'Members', icon: Users, count: members.length },
                ...(perms.canManageInvitations
                  ? [{ value: 'invitations', label: 'Invitations', icon: Mail, count: invitations.filter((i) => i.status === 'pending').length }]
                  : []),
                { value: 'overview', label: 'Projects & Tasks', icon: Folder },
                { value: 'settings', label: 'Settings', icon: Settings },
              ]}
            />

            {perms.canManageInvitations && (
              <Button size="sm" onClick={() => onOpenInvite(team)}>
                <UserPlus className="h-4 w-4" />
                Invite Member
              </Button>
            )}
          </div>

          {activeTab === 'members' && (
            <div className="space-y-3">
              {membersError && (
                <p className="text-xs font-medium text-red-500">{membersError}</p>
              )}
              {membersLoading ? (
                <div className="space-y-2">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
                  {members.map((m) => {
                    const isSelf = m.userId === perms.currentUserId
                    const allowRoleEdit = perms.canChangeMemberRole(m.role, ownerCount)
                    const allowRemove = perms.canRemoveMember(m.userId, m.role, ownerCount)

                    return (
                      <div
                        key={m.id}
                        className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <Avatar
                            name={m.fullName}
                            initials={m.initials}
                            color={m.avatarColor}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold">
                              {m.fullName} {isSelf ? '(You)' : ''}
                            </p>
                            <p className="text-xs text-[var(--text-muted)]">
                              {m.roleTitle} · Joined {new Date(m.joinedAt).toLocaleDateString()}
                            </p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          {allowRoleEdit ? (
                            <div className="w-28">
                              <Select
                                aria-label={`Role for ${m.fullName}`}
                                value={m.role}
                                disabled={membersMutating}
                                onChange={(e) => handleRoleChange(m, e.target.value)}
                                options={[
                                  { value: 'member', label: 'member' },
                                  { value: 'admin', label: 'admin' },
                                  { value: 'owner', label: 'owner' },
                                ]}
                              />
                            </div>
                          ) : (
                            <Badge tone={ROLE_TONES[m.role] || 'neutral'}>{m.role}</Badge>
                          )}

                          {allowRemove && !isSelf && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={membersMutating}
                              onClick={() => setRemovingMember(m)}
                              className="text-red-500 hover:bg-red-500/10"
                            >
                              Remove
                            </Button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'invitations' && perms.canManageInvitations && (
            <div className="space-y-3">
              {invLoading ? (
                <Skeleton className="h-24 w-full" />
              ) : invitations.length === 0 ? (
                <p className="rounded-xl border border-[var(--border-subtle)] p-4 text-sm text-[var(--text-muted)]">
                  No invitations have been created for this team yet.
                </p>
              ) : (
                <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
                  {invitations.map((inv) => {
                    const isExpired =
                      inv.status === 'pending' && new Date(inv.expiresAt) <= new Date()
                    const displayStatus = isExpired ? 'expired' : inv.status

                    return (
                      <div
                        key={inv.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{inv.invitedEmail}</p>
                          <p className="text-xs text-[var(--text-muted)]">
                            Role: {inv.role} · Expires {new Date(inv.expiresAt).toLocaleDateString()}
                          </p>
                        </div>

                        <div className="flex items-center gap-2">
                          <Badge tone={INV_TONES[displayStatus] || 'neutral'}>
                            {displayStatus}
                          </Badge>
                          {displayStatus === 'pending' && (
                            <Button
                              variant="ghost"
                              size="sm"
                              disabled={invMutating}
                              onClick={async () => {
                                try {
                                  await revokeInvitation(inv.id)
                                  toast.success('Invitation revoked')
                                } catch (err) {
                                  toast.error(err?.message || 'Unable to revoke invitation.')
                                }
                              }}
                              className="text-red-500 hover:bg-red-500/10"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Revoke
                            </Button>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <Folder className="h-3.5 w-3.5" />
                  Team Projects ({teamProjects.length})
                </h4>
                {teamProjects.length === 0 ? (
                  <p className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)]">
                    No team projects yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
                    {teamProjects.slice(0, 5).map((p) => (
                      <div key={p.id} className="flex items-center justify-between px-3 py-2.5">
                        <span className="truncate text-xs font-medium">{p.name}</span>
                        <StatusBadge status={p.status} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
                  <ListTodo className="h-3.5 w-3.5" />
                  Recent Team Tasks ({teamTasks.length})
                </h4>
                {teamTasks.length === 0 ? (
                  <p className="rounded-xl border border-[var(--border-subtle)] p-3 text-xs text-[var(--text-muted)]">
                    No team tasks yet.
                  </p>
                ) : (
                  <div className="divide-y divide-[var(--border-subtle)] rounded-xl border border-[var(--border-subtle)]">
                    {teamTasks.slice(0, 5).map((t) => (
                      <div key={t.id} className="flex items-center justify-between gap-2 px-3 py-2.5">
                        <span className="truncate text-xs font-medium">{t.title}</span>
                        <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                          {formatShortDate(t.dueDate)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="space-y-4">
              {perms.canEditTeam && (
                <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-4">
                  <div>
                    <p className="text-sm font-semibold">Team Details</p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Update the team name or description.
                    </p>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      onClose()
                      onEditTeam(team)
                    }}
                  >
                    Edit Team
                  </Button>
                </div>
              )}

              <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] p-4">
                <div>
                  <p className="text-sm font-semibold">Leave Team</p>
                  <p className="text-xs text-[var(--text-secondary)]">
                    {team.role === 'owner' && ownerCount <= 1
                      ? 'You are the final owner. Promote another owner or delete the team.'
                      : 'Remove yourself from this team and clear your team task assignments.'}
                  </p>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={team.role === 'owner' && ownerCount <= 1}
                  onClick={() => setLeaveConfirmOpen(true)}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  Leave
                </Button>
              </div>

              {perms.canDeleteTeam && (
                <div className="flex items-center justify-between rounded-xl border border-red-500/30 bg-red-500/5 p-4">
                  <div>
                    <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                      Delete Team
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      Permanently deletes this team, its projects, tasks, and invitations.
                    </p>
                  </div>
                  <Button
                    variant="danger"
                    size="sm"
                    onClick={() => setDeleteTeamConfirmOpen(true)}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Delete Team
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(removingMember)}
        onClose={() => setRemovingMember(null)}
        title="Remove Team Member"
        message={`Remove ${removingMember?.fullName} from ${team.name}? They will immediately lose team access and their assignments on this team's tasks will be cleared.`}
        confirmLabel="Remove Member"
        onConfirm={handleConfirmRemove}
      />

      <ConfirmDialog
        open={leaveConfirmOpen}
        onClose={() => setLeaveConfirmOpen(false)}
        title="Leave Team"
        message={`Are you sure you want to leave "${team.name}"?`}
        confirmLabel="Leave Team"
        onConfirm={handleConfirmLeave}
      />

      <ConfirmDialog
        open={deleteTeamConfirmOpen}
        onClose={() => setDeleteTeamConfirmOpen(false)}
        title="Delete Team Permanently"
        message={`Delete "${team.name}"? All team projects, team tasks, comments, and invitations will be permanently removed.`}
        confirmLabel="Delete Team"
        onConfirm={handleConfirmDeleteTeam}
      />
    </>
  )
}
