import { useMemo, useState } from 'react'
import { AlertCircle, Calendar, Folder, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  ProgressBar,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
} from '../../components/common'
import { StaggerGroup, StaggerItem } from '../../components/common/MotionPrimitives'
import { PersonalProjectDetailsModal } from '../../features/projects/PersonalProjectDetailsModal'
import { PersonalProjectFormModal } from '../../features/projects/PersonalProjectFormModal'
import { TeamProjectDetailsModal } from '../../features/projects/TeamProjectDetailsModal'
import { TeamProjectFormModal } from '../../features/projects/TeamProjectFormModal'
import { useAuth } from '../../hooks/useAuth'
import { useDashboard } from '../../hooks/useDashboard'
import { useProjects } from '../../hooks/useProjects'
import { useTeamProjects } from '../../hooks/useTeamProjects'
import { useTeams } from '../../hooks/useTeams'
import { formatShortDate } from '../../utils/dateUtils'
import { deriveProjectProgress } from '../../utils/taskStats'
import { canManageTeamProjects } from '../../utils/teamPermissions'

export default function ProjectsPage() {
  const { signOut } = useAuth()
  const [scopeTab, setScopeTab] = useState('personal') // 'personal' | 'team'
  const [teamFilter, setTeamFilter] = useState('all')

  // Live Personal Projects
  const {
    projects: personalProjects,
    isLoading: personalLoading,
    error: personalError,
    isAuthError: personalAuthError,
    isMutating: personalMutating,
    refresh: refreshPersonal,
    createProject: createPersonalProject,
    updateProject: updatePersonalProject,
    removeProject: removePersonalProject,
  } = useProjects()

  // Live Team Projects
  const { teams } = useTeams()
  const {
    projects: teamProjects,
    isLoading: teamLoading,
    error: teamError,
    isAuthError: teamAuthError,
    isMutating: teamMutating,
    refresh: refreshTeam,
    createProject: createTeamProject,
    updateProject: updateTeamProject,
    removeProject: removeTeamProject,
  } = useTeamProjects(teamFilter)

  // Live tasks from useDashboard for accurate project progress bars
  const { tasks: liveTasks } = useDashboard()

  const [personalFormOpen, setPersonalFormOpen] = useState(false)
  const [editingPersonal, setEditingPersonal] = useState(null)
  const [detailsPersonal, setDetailsPersonal] = useState(null)
  const [deletingPersonal, setDeletingPersonal] = useState(null)

  const [teamFormOpen, setTeamFormOpen] = useState(false)
  const [editingTeamProj, setEditingTeamProj] = useState(null)
  const [detailsTeamProj, setDetailsTeamProj] = useState(null)
  const [deletingTeamProj, setDeletingTeamProj] = useState(null)

  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams])
  const manageableTeams = useMemo(
    () => teams.filter((t) => canManageTeamProjects(t.role)),
    [teams]
  )

  const handleSavePersonal = async (values, projectId) => {
    if (projectId) {
      await updatePersonalProject(projectId, values)
    } else {
      await createPersonalProject(values)
    }
  }

  const handleSaveTeam = async (values, projectId) => {
    if (projectId) {
      await updateTeamProject(projectId, values)
    } else {
      await createTeamProject(values)
    }
  }

  const handleDeletePersonal = async () => {
    if (!deletingPersonal || personalMutating) return
    try {
      await removePersonalProject(deletingPersonal.id)
      toast.success('Personal project deleted', {
        description: 'Associated personal tasks were preserved without a project.',
      })
    } catch (err) {
      toast.error(err?.message || 'Unable to delete project.')
    }
  }

  const handleDeleteTeam = async () => {
    if (!deletingTeamProj || teamMutating) return
    try {
      await removeTeamProject(deletingTeamProj.id)
      toast.success('Team project deleted', {
        description: 'Associated team tasks were preserved without a project.',
      })
    } catch (err) {
      toast.error(err?.message || 'Unable to delete team project.')
    }
  }

  const isPersonal = scopeTab === 'personal'
  const activeLoading = isPersonal ? personalLoading : teamLoading
  const activeError = isPersonal ? personalError : teamError
  const activeAuthError = isPersonal ? personalAuthError : teamAuthError
  const activeRefresh = isPersonal ? refreshPersonal : refreshTeam

  return (
    <div className="space-y-6">
      <PageHeader
        title="Projects"
        description={
          isPersonal
            ? 'Private personal projects stored in Supabase.'
            : 'Shared team projects scoped to your joined team workspaces.'
        }
        badge={
          <Badge tone="success">
            {isPersonal ? personalProjects.length : teamProjects.length} live
          </Badge>
        }
        actions={
          <>
            <Tabs
              activeTab={scopeTab}
              onChange={setScopeTab}
              tabs={[
                { value: 'personal', label: 'Personal (Live)', count: personalProjects.length },
                { value: 'team', label: 'Team (Live)', count: teamProjects.length },
              ]}
            />
            <Button
              variant="outline"
              size="icon"
              onClick={activeRefresh}
              disabled={activeLoading}
              aria-label="Refresh projects"
            >
              <RefreshCw className={`h-4 w-4 ${activeLoading ? 'animate-spin' : ''}`} />
            </Button>
            {isPersonal ? (
              <Button
                onClick={() => {
                  setEditingPersonal(null)
                  setPersonalFormOpen(true)
                }}
              >
                <Plus className="h-4 w-4" />
                New Project
              </Button>
            ) : (
              manageableTeams.length > 0 && (
                <Button
                  onClick={() => {
                    setEditingTeamProj(null)
                    setTeamFormOpen(true)
                  }}
                >
                  <Plus className="h-4 w-4" />
                  New Team Project
                </Button>
              )
            )}
          </>
        }
      />

      {!isPersonal && teams.length > 0 && (
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="w-full sm:w-60">
              <Select
                aria-label="Filter team projects by team"
                value={teamFilter}
                onChange={(e) => setTeamFilter(e.target.value)}
                options={[
                  { value: 'all', label: 'All Joined Teams' },
                  ...teams.map((t) => ({ value: t.id, label: `Team: ${t.name}` })),
                ]}
              />
            </div>
            {manageableTeams.length === 0 && (
              <p className="text-xs text-[var(--text-muted)]">
                Only team owners and admins can create or edit team projects.
              </p>
            )}
          </div>
        </Card>
      )}

      {activeError ? (
        <Card className="border-red-500/30 bg-red-500/5 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
              <div>
                <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                  Unable to load projects
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{activeError}</p>
              </div>
            </div>
            {activeAuthError ? (
              <Button size="sm" variant="danger" onClick={signOut}>
                Sign In Again
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={activeRefresh}>
                Retry
              </Button>
            )}
          </div>
        </Card>
      ) : activeLoading ? (
        <div className="grid gap-5 md:grid-cols-2">
          <Skeleton className="h-48 rounded-xl" />
          <Skeleton className="h-48 rounded-xl" />
        </div>
      ) : isPersonal ? (
        personalProjects.length === 0 ? (
          <EmptyState
            icon={Folder}
            title="No personal projects yet"
            description="Group your private personal tasks into focused projects stored in Supabase."
            action={
              <Button
                onClick={() => {
                  setEditingPersonal(null)
                  setPersonalFormOpen(true)
                }}
              >
                <Plus className="h-4 w-4" />
                Create Personal Project
              </Button>
            }
          />
        ) : (
          <StaggerGroup className="grid gap-5 md:grid-cols-2">
            {personalProjects.map((project) => {
              const prog = deriveProjectProgress(project.id, liveTasks)
              return (
                <StaggerItem key={project.id}>
                <Card interactive className="flex h-full flex-col justify-between">
                  <div>
                    <CardHeader>
                      <div className="flex items-center gap-3">
                        <span
                          className="flex h-9 w-9 items-center justify-center rounded-xl text-white"
                          style={{ backgroundColor: project.color }}
                        >
                          <Folder className="h-4 w-4" />
                        </span>
                        <div>
                          <CardTitle>{project.name}</CardTitle>
                          <p className="mt-0.5 flex items-center gap-1 text-xs text-[var(--text-muted)]">
                            <Calendar className="h-3 w-3" />
                            {project.deadline
                              ? `Due ${formatShortDate(project.deadline)}`
                              : 'No deadline'}
                          </p>
                        </div>
                      </div>
                      <StatusBadge status={project.status} />
                    </CardHeader>

                    <CardContent className="space-y-4">
                      <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                        {project.description || 'No description provided.'}
                      </p>
                      <ProgressBar value={prog.percentage} color={project.color} showLabel />
                      <p className="text-xs text-[var(--text-muted)]">
                        {prog.completed} of {prog.total} personal task{prog.total === 1 ? '' : 's'} completed
                      </p>
                    </CardContent>
                  </div>

                  <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-5 py-3.5">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setDetailsPersonal(project)}
                    >
                      View Details
                    </Button>
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${project.name}`}
                        onClick={() => {
                          setEditingPersonal(project)
                          setPersonalFormOpen(true)
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${project.name}`}
                        onClick={() => setDeletingPersonal(project)}
                        className="text-red-500 hover:bg-red-500/10 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </Card>
                </StaggerItem>
              )
            })}
          </StaggerGroup>
        )
      ) : teamProjects.length === 0 ? (
        <EmptyState
          icon={Folder}
          title={teams.length === 0 ? 'Join or create a team first' : 'No team projects yet'}
          description={
            teams.length === 0
              ? 'Create a team on the Teams page to start organizing shared projects.'
              : 'Team owners and admins can create shared projects here.'
          }
          action={
            manageableTeams.length > 0 ? (
              <Button
                onClick={() => {
                  setEditingTeamProj(null)
                  setTeamFormOpen(true)
                }}
              >
                <Plus className="h-4 w-4" />
                Create Team Project
              </Button>
            ) : null
          }
        />
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {teamProjects.map((project) => {
            const team = teamMap.get(project.teamId)
            const canManage = canManageTeamProjects(team?.role)
            const prog = deriveProjectProgress(project.id, liveTasks)

            return (
              <Card key={project.id} className="flex flex-col justify-between">
                <div>
                  <CardHeader>
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-white"
                        style={{ backgroundColor: project.color }}
                      >
                        <Folder className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <CardTitle className="truncate">{project.name}</CardTitle>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                          <span>{team?.name || 'Team'}</span>
                          <span>·</span>
                          <span>
                            {project.deadline
                              ? `Due ${formatShortDate(project.deadline)}`
                              : 'No deadline'}
                          </span>
                        </p>
                      </div>
                    </div>
                    <StatusBadge status={project.status} />
                  </CardHeader>

                  <CardContent className="space-y-4">
                    <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                      {project.description || 'No description provided.'}
                    </p>
                    <ProgressBar value={prog.percentage} color={project.color} showLabel />
                    <p className="text-xs text-[var(--text-muted)]">
                      {prog.completed} of {prog.total} team task{prog.total === 1 ? '' : 's'} completed
                    </p>
                  </CardContent>
                </div>

                <div className="flex items-center justify-between border-t border-[var(--border-subtle)] px-5 py-3.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setDetailsTeamProj(project)}
                  >
                    View Details
                  </Button>
                  {canManage && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${project.name}`}
                        onClick={() => {
                          setEditingTeamProj(project)
                          setTeamFormOpen(true)
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${project.name}`}
                        onClick={() => setDeletingTeamProj(project)}
                        className="text-red-500 hover:bg-red-500/10 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </Card>
            )
          })}
        </div>
      )}

      {/* Personal Modals */}
      <PersonalProjectFormModal
        open={personalFormOpen}
        onClose={() => setPersonalFormOpen(false)}
        project={editingPersonal}
        onSave={handleSavePersonal}
        isSaving={personalMutating}
      />

      <PersonalProjectDetailsModal
        open={Boolean(detailsPersonal)}
        project={detailsPersonal}
        onClose={() => setDetailsPersonal(null)}
        onEdit={(p) => {
          setEditingPersonal(p)
          setPersonalFormOpen(true)
        }}
        onDelete={(p) => setDeletingPersonal(p)}
      />

      <ConfirmDialog
        open={Boolean(deletingPersonal)}
        onClose={() => setDeletingPersonal(null)}
        title="Delete Personal Project"
        message={`Are you sure you want to permanently delete "${deletingPersonal?.name}"? Associated personal tasks will be kept in your workspace with their project cleared.`}
        confirmLabel="Delete Project"
        onConfirm={handleDeletePersonal}
      />

      {/* Team Modals */}
      <TeamProjectFormModal
        open={teamFormOpen}
        onClose={() => setTeamFormOpen(false)}
        project={editingTeamProj}
        teams={teams}
        defaultTeamId={teamFilter !== 'all' ? teamFilter : ''}
        onSave={handleSaveTeam}
        isSaving={teamMutating}
      />

      <TeamProjectDetailsModal
        open={Boolean(detailsTeamProj)}
        project={detailsTeamProj}
        teamName={detailsTeamProj ? teamMap.get(detailsTeamProj.teamId)?.name : ''}
        canManage={
          detailsTeamProj
            ? canManageTeamProjects(teamMap.get(detailsTeamProj.teamId)?.role)
            : false
        }
        onClose={() => setDetailsTeamProj(null)}
        onEdit={(p) => {
          setEditingTeamProj(p)
          setTeamFormOpen(true)
        }}
        onDelete={(p) => setDeletingTeamProj(p)}
      />

      <ConfirmDialog
        open={Boolean(deletingTeamProj)}
        onClose={() => setDeletingTeamProj(null)}
        title="Delete Team Project"
        message={`Are you sure you want to permanently delete "${deletingTeamProj?.name}"? Associated team tasks will be kept in the team workspace with their project cleared.`}
        confirmLabel="Delete Team Project"
        onConfirm={handleDeleteTeam}
      />
    </div>
  )
}
