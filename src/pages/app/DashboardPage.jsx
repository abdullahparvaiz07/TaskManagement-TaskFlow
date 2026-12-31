import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useOutletContext } from 'react-router-dom'
import { toast } from 'sonner'
import { ConfirmDialog } from '../../components/common'
import { CreativeDashboardContent } from '../../components/creative-playground/CreativeDashboard'
import { PersonalProjectDetailsModal } from '../../features/projects/PersonalProjectDetailsModal'
import { PersonalProjectFormModal } from '../../features/projects/PersonalProjectFormModal'
import { TeamProjectDetailsModal } from '../../features/projects/TeamProjectDetailsModal'
import { TeamProjectFormModal } from '../../features/projects/TeamProjectFormModal'
import { PersonalTaskDetailsModal } from '../../features/tasks/PersonalTaskDetailsModal'
import { PersonalTaskFormModal } from '../../features/tasks/PersonalTaskFormModal'
import { TeamTaskDetailsModal } from '../../features/tasks/TeamTaskDetailsModal'
import { TeamTaskFormModal } from '../../features/tasks/TeamTaskFormModal'
import { useAuth } from '../../hooks/useAuth'
import { useDashboard } from '../../hooks/useDashboard'
import { useTaskMutations } from '../../hooks/useTaskMutations'
import { useWorkspace } from '../../hooks/useWorkspace'
import {
  deletePersonalProject,
  deleteTeamProject,
  toFriendlyProjectError,
} from '../../services/projectService'
import { deleteTeamTask, toFriendlyTaskError, updateTeamTask } from '../../services/taskService'
import { notifyPersonalDataChanged, notifyTeamDataChanged } from '../../utils/dataEvents'
import { canManageTeamProjects, canUpdateTeamTaskStatus } from '../../utils/teamPermissions'

export default function DashboardPage() {
  const navigate = useNavigate()
  const outletContext = useOutletContext() || {}
  const { user, profile, signOut } = useAuth()
  const { activeWorkspaceId, activeTeam, teams: workspaceTeams } = useWorkspace()
  const { updateTask: updatePersonalTask, deleteTask: deletePersonalTask } = useTaskMutations()

  const {
    tasks,
    projects,
    teams,
    setWorkspaceFilter,
    isLoading,
    error,
    isAuthError,
    refresh,
  } = useDashboard()

  // Keep Dashboard scope synchronized with the Sidebar Workspace switcher
  useEffect(() => {
    setWorkspaceFilter(activeWorkspaceId || 'all')
  }, [activeWorkspaceId, setWorkspaceFilter])

  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams])
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])

  // Real modal state for tasks & projects opened from the dashboard
  const [detailsPersonalTask, setDetailsPersonalTask] = useState(null)
  const [editingPersonalTask, setEditingPersonalTask] = useState(null)
  const [personalTaskFormOpen, setPersonalTaskFormOpen] = useState(false)
  const [deletingPersonalTask, setDeletingPersonalTask] = useState(null)

  const [detailsTeamTask, setDetailsTeamTask] = useState(null)
  const [editingTeamTask, setEditingTeamTask] = useState(null)
  const [teamTaskFormOpen, setTeamTaskFormOpen] = useState(false)
  const [deletingTeamTask, setDeletingTeamTask] = useState(null)

  const [personalProjectFormOpen, setPersonalProjectFormOpen] = useState(false)
  const [editingPersonalProject, setEditingPersonalProject] = useState(null)
  const [detailsPersonalProject, setDetailsPersonalProject] = useState(null)
  const [deletingPersonalProject, setDeletingPersonalProject] = useState(null)

  const [teamProjectFormOpen, setTeamProjectFormOpen] = useState(false)
  const [editingTeamProject, setEditingTeamProject] = useState(null)
  const [detailsTeamProject, setDetailsTeamProject] = useState(null)
  const [deletingTeamProject, setDeletingTeamProject] = useState(null)

  const displayName = profile?.full_name || user?.email?.split('@')[0] || 'there'

  const handleToggleTask = async (task, isCompleted) => {
    const nextStatus = isCompleted ? 'completed' : 'todo'
    if (task.isPersonal) {
      await updatePersonalTask(task.id, { status: nextStatus })
      toast.success(isCompleted ? 'Task completed' : 'Task reopened')
      return
    }

    const team = teamMap.get(task.teamId)
    if (!canUpdateTeamTaskStatus(team?.role, task, user?.id)) {
      throw new Error('You do not have permission to update this team task.')
    }

    try {
      await updateTeamTask(task.id, { status: nextStatus })
      notifyTeamDataChanged()
      toast.success(isCompleted ? 'Task completed' : 'Task reopened')
    } catch (err) {
      throw new Error(toFriendlyTaskError(err, 'Unable to update team task.'))
    }
  }

  const handleOpenTask = (task) => {
    if (task.isPersonal) {
      setDetailsPersonalTask(task)
    } else {
      setDetailsTeamTask(task)
    }
  }

  const handleNewTask = () => {
    if (activeTeam) {
      outletContext.openCreateTeamTask?.('todo')
    } else {
      outletContext.openCreatePersonalTask?.('todo')
    }
  }

  const handleNewProject = () => {
    if (activeTeam && canManageTeamProjects(activeTeam.role)) {
      setEditingTeamProject(null)
      setTeamProjectFormOpen(true)
    } else {
      setEditingPersonalProject(null)
      setPersonalProjectFormOpen(true)
    }
  }

  const handleOpenProject = (project) => {
    if (project.isPersonal) {
      setDetailsPersonalProject(project)
    } else {
      setDetailsTeamProject(project)
    }
  }

  const handleConfirmDeleteTask = async () => {
    if (deletingPersonalTask) {
      try {
        await deletePersonalTask(deletingPersonalTask.id)
        toast.success('Task permanently deleted')
      } catch (err) {
        toast.error(err?.message || 'Unable to delete task.')
      }
      setDeletingPersonalTask(null)
      return
    }
    if (deletingTeamTask) {
      try {
        await deleteTeamTask(deletingTeamTask.id)
        notifyTeamDataChanged()
        toast.success('Team task deleted')
      } catch (err) {
        toast.error(toFriendlyTaskError(err, 'Unable to delete team task.'))
      }
      setDeletingTeamTask(null)
    }
  }

  const handleConfirmDeleteProject = async () => {
    if (deletingPersonalProject) {
      try {
        await deletePersonalProject(user?.id, deletingPersonalProject.id)
        notifyPersonalDataChanged()
        toast.success('Project deleted (tasks preserved)')
      } catch (err) {
        toast.error(toFriendlyProjectError(err, 'Unable to delete project.'))
      }
      setDeletingPersonalProject(null)
      return
    }
    if (deletingTeamProject) {
      try {
        await deleteTeamProject(deletingTeamProject.id)
        notifyTeamDataChanged()
        toast.success('Team project deleted (tasks preserved)')
      } catch (err) {
        toast.error(toFriendlyProjectError(err, 'Unable to delete team project.'))
      }
      setDeletingTeamProject(null)
    }
  }

  const selectedTeamForProject = detailsTeamProject
    ? teamMap.get(detailsTeamProject.teamId)
    : null

  return (
    <>
      <CreativeDashboardContent
        userName={displayName}
        tasks={tasks}
        projects={projects}
        loading={isLoading}
        error={error || ''}
        onRetry={isAuthError ? signOut : refresh}
        onToggleTask={handleToggleTask}
        onOpenTask={handleOpenTask}
        onNewTask={handleNewTask}
        onNewProject={handleNewProject}
        onOpenProject={handleOpenProject}
        onViewTasks={() => navigate('/app/tasks')}
        onViewProjects={() => navigate('/app/projects')}
      />

      {/* Personal Task Modals */}
      <PersonalTaskFormModal
        open={personalTaskFormOpen}
        onClose={() => setPersonalTaskFormOpen(false)}
        task={editingPersonalTask}
      />
      <PersonalTaskDetailsModal
        open={Boolean(detailsPersonalTask)}
        task={detailsPersonalTask}
        projectName={
          detailsPersonalTask?.projectId
            ? projectMap.get(detailsPersonalTask.projectId)?.name
            : ''
        }
        onClose={() => setDetailsPersonalTask(null)}
        onEdit={(t) => {
          setEditingPersonalTask(t)
          setPersonalTaskFormOpen(true)
        }}
        onDelete={(t) => setDeletingPersonalTask(t)}
      />

      {/* Team Task Modals */}
      <TeamTaskFormModal
        open={teamTaskFormOpen}
        onClose={() => setTeamTaskFormOpen(false)}
        task={editingTeamTask}
        teams={workspaceTeams}
        defaultTeamId={activeTeam?.id || workspaceTeams[0]?.id || ''}
      />
      <TeamTaskDetailsModal
        open={Boolean(detailsTeamTask)}
        task={detailsTeamTask}
        teamName={detailsTeamTask ? teamMap.get(detailsTeamTask.teamId)?.name : ''}
        teamRole={detailsTeamTask ? teamMap.get(detailsTeamTask.teamId)?.role : null}
        projectName={
          detailsTeamTask?.projectId ? projectMap.get(detailsTeamTask.projectId)?.name : ''
        }
        onClose={() => setDetailsTeamTask(null)}
        onEdit={(t) => {
          setEditingTeamTask(t)
          setTeamTaskFormOpen(true)
        }}
        onDelete={(t) => setDeletingTeamTask(t)}
      />

      {/* Personal Project Modals */}
      <PersonalProjectFormModal
        open={personalProjectFormOpen}
        onClose={() => setPersonalProjectFormOpen(false)}
        project={editingPersonalProject}
      />
      <PersonalProjectDetailsModal
        open={Boolean(detailsPersonalProject)}
        project={detailsPersonalProject}
        onClose={() => setDetailsPersonalProject(null)}
        onEdit={(p) => {
          setEditingPersonalProject(p)
          setPersonalProjectFormOpen(true)
        }}
        onDelete={(p) => setDeletingPersonalProject(p)}
      />

      {/* Team Project Modals */}
      <TeamProjectFormModal
        open={teamProjectFormOpen}
        onClose={() => setTeamProjectFormOpen(false)}
        project={editingTeamProject}
        teams={workspaceTeams}
        defaultTeamId={activeTeam?.id || workspaceTeams[0]?.id || ''}
      />
      <TeamProjectDetailsModal
        open={Boolean(detailsTeamProject)}
        project={detailsTeamProject}
        teamName={selectedTeamForProject?.name || 'Team'}
        canManage={canManageTeamProjects(selectedTeamForProject?.role)}
        onClose={() => setDetailsTeamProject(null)}
        onEdit={(p) => {
          setEditingTeamProject(p)
          setTeamProjectFormOpen(true)
        }}
        onDelete={(p) => setDeletingTeamProject(p)}
      />

      <ConfirmDialog
        open={Boolean(deletingPersonalTask || deletingTeamTask)}
        onClose={() => {
          setDeletingPersonalTask(null)
          setDeletingTeamTask(null)
        }}
        title="Delete Task"
        message={`Are you sure you want to permanently delete "${(deletingPersonalTask || deletingTeamTask)?.title}"?`}
        confirmLabel="Delete Permanently"
        onConfirm={handleConfirmDeleteTask}
      />

      <ConfirmDialog
        open={Boolean(deletingPersonalProject || deletingTeamProject)}
        onClose={() => {
          setDeletingPersonalProject(null)
          setDeletingTeamProject(null)
        }}
        title="Delete Project"
        message={`Delete "${(deletingPersonalProject || deletingTeamProject)?.name}"? Associated tasks will be preserved.`}
        confirmLabel="Delete Project"
        onConfirm={handleConfirmDeleteProject}
      />
    </>
  )
}
