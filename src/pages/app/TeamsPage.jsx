import { useState } from 'react'
import { AlertCircle, Plus, RefreshCw, Settings2, UserPlus, Users } from 'lucide-react'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  PageHeader,
  Skeleton,
} from '../../components/common'
import { StaggerGroup, StaggerItem } from '../../components/common/MotionPrimitives'
import { InviteMemberModal } from '../../features/teams/InviteMemberModal'
import { TeamDetailsModal } from '../../features/teams/TeamDetailsModal'
import { TeamFormModal } from '../../features/teams/TeamFormModal'
import { useAuth } from '../../hooks/useAuth'
import { useInvitations } from '../../hooks/useInvitations'
import { useTeams } from '../../hooks/useTeams'
import { canManageInvitations } from '../../utils/teamPermissions'

const ROLE_TONES = {
  owner: 'primary',
  admin: 'secondary',
  member: 'success',
}

export default function TeamsPage() {
  const { signOut } = useAuth()
  const {
    teams,
    isLoading,
    error,
    isAuthError,
    isMutating,
    refresh,
    createTeam,
    updateTeam,
    deleteTeam,
  } = useTeams()

  const [formOpen, setFormOpen] = useState(false)
  const [editingTeam, setEditingTeam] = useState(null)
  const [detailsTeamId, setDetailsTeamId] = useState(null)
  const [inviteTargetTeam, setInviteTargetTeam] = useState(null)

  const detailsTeam = teams.find((t) => t.id === detailsTeamId) || null

  const { sendInvitation, isMutating: inviteMutating } = useInvitations(
    inviteTargetTeam?.id || null,
    inviteTargetTeam?.role || null
  )

  const handleSaveTeam = async (values, teamId) => {
    if (teamId) {
      await updateTeam(teamId, values)
    } else {
      await createTeam(values)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Teams"
        description="Collaborate in shared workspaces with role-based permissions and secure invitations."
        badge={<Badge tone="success">{teams.length} live</Badge>}
        actions={
          <>
            <Button
              variant="outline"
              size="icon"
              onClick={refresh}
              disabled={isLoading}
              aria-label="Refresh teams"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
            <Button
              onClick={() => {
                setEditingTeam(null)
                setFormOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              Create Team
            </Button>
          </>
        }
      />

      {error ? (
        <Card className="border-red-500/30 bg-red-500/5 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
              <div>
                <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                  Unable to load teams
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{error}</p>
              </div>
            </div>
            {isAuthError ? (
              <Button size="sm" variant="danger" onClick={signOut}>
                Sign In Again
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={refresh}>
                Retry
              </Button>
            )}
          </div>
        </Card>
      ) : isLoading ? (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-44 rounded-xl" />
        </div>
      ) : teams.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No teams yet"
          description="Create your first team workspace or open an invitation link shared by a teammate."
          action={
            <Button
              onClick={() => {
                setEditingTeam(null)
                setFormOpen(true)
              }}
            >
              <Plus className="h-4 w-4" />
              Create Team
            </Button>
          }
        />
      ) : (
        <StaggerGroup className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {teams.map((team) => {
            const canInvite = canManageInvitations(team.role)
            return (
              <StaggerItem key={team.id}>
              <Card interactive className="flex h-full flex-col justify-between">
                <div>
                  <CardHeader>
                    <div className="flex items-center gap-2.5 min-w-0">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-500/10 text-primary-600 dark:text-primary-400">
                        <Users className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <CardTitle className="truncate">{team.name}</CardTitle>
                        <p className="text-xs text-[var(--text-muted)]">
                          Joined {new Date(team.joinedAt).toLocaleDateString()}
                        </p>
                      </div>
                    </div>
                    <Badge tone={ROLE_TONES[team.role] || 'neutral'}>{team.role}</Badge>
                  </CardHeader>

                  <CardContent>
                    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                      {team.description || 'Collaborative team workspace.'}
                    </p>
                  </CardContent>
                </div>

                <div className="flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] px-5 py-3.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDetailsTeamId(team.id)}
                  >
                    <Settings2 className="h-3.5 w-3.5" />
                    Manage
                  </Button>
                  {canInvite && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => setInviteTargetTeam(team)}
                    >
                      <UserPlus className="h-3.5 w-3.5" />
                      Invite
                    </Button>
                  )}
                </div>
              </Card>
              </StaggerItem>
            )
          })}
        </StaggerGroup>
      )}

      <TeamFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        team={editingTeam}
        onSave={handleSaveTeam}
        isSaving={isMutating}
      />

      <InviteMemberModal
        open={Boolean(inviteTargetTeam)}
        onClose={() => setInviteTargetTeam(null)}
        team={inviteTargetTeam}
        actorRole={inviteTargetTeam?.role}
        onCreateInvitation={sendInvitation}
        isSaving={inviteMutating}
      />

      <TeamDetailsModal
        open={Boolean(detailsTeam)}
        team={detailsTeam}
        onClose={() => setDetailsTeamId(null)}
        onEditTeam={(t) => {
          setEditingTeam(t)
          setFormOpen(true)
        }}
        onDeleteTeam={deleteTeam}
        onOpenInvite={(t) => setInviteTargetTeam(t)}
      />
    </div>
  )
}
