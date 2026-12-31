import { useMemo, useState } from 'react'
import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  LayoutList,
  Pencil,
  Plus,
  RefreshCw,
  Table2,
  Trash2,
} from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  PriorityBadge,
  SearchInput,
  Select,
  Skeleton,
  StatusBadge,
  Tabs,
} from '../../components/common'
import { PersonalTaskDetailsModal } from '../../features/tasks/PersonalTaskDetailsModal'
import { PersonalTaskFormModal } from '../../features/tasks/PersonalTaskFormModal'
import { TeamTaskDetailsModal } from '../../features/tasks/TeamTaskDetailsModal'
import { TeamTaskFormModal } from '../../features/tasks/TeamTaskFormModal'
import { useAuth } from '../../hooks/useAuth'
import { useProjects } from '../../hooks/useProjects'
import { useTaskMutations } from '../../hooks/useTaskMutations'
import { useTasks } from '../../hooks/useTasks'
import { useTeamProjects } from '../../hooks/useTeamProjects'
import { useTeamTasks } from '../../hooks/useTeamTasks'
import { useTeams } from '../../hooks/useTeams'
import {
  bulkDeleteTeamTasks,
  bulkUpdateTeamTasks,
  completeTeamTask,
  deleteTeamTask,
  reopenTeamTask,
  toFriendlyTaskError,
} from '../../services/taskService'
import { notifyTeamDataChanged } from '../../utils/dataEvents'
import { formatShortDate, getTodayInTimezone, isOverdue } from '../../utils/dateUtils'
import {
  canDeleteTeamTask,
  canEditFullTeamTask,
  canUpdateTeamTaskStatus,
} from '../../utils/teamPermissions'

export default function MyTasksPage() {
  const { user, profile, signOut } = useAuth()
  const todayIso = getTodayInTimezone(profile?.timezone)

  const [scopeTab, setScopeTab] = useState('personal') // 'personal' | 'team'
  const [viewMode, setViewMode] = useState('list')

  // Live Personal Tasks
  const personal = useTasks({ pageSize: 20 })
  const { projects: personalProjects } = useProjects()
  const {
    isMutating: personalMutating,
    completeTask: completePersonal,
    reopenTask: reopenPersonal,
    deleteTask: deletePersonal,
    bulkUpdateTasks: bulkUpdatePersonal,
    bulkDeleteTasks: bulkDeletePersonal,
  } = useTaskMutations()

  // Live Team Tasks
  const { teams } = useTeams()
  const team = useTeamTasks({ pageSize: 20 })
  const { projects: teamProjects } = useTeamProjects(team.teamFilter)
  const [teamMutating, setTeamMutating] = useState(false)

  const [selectedIds, setSelectedIds] = useState([])
  const [personalFormOpen, setPersonalFormOpen] = useState(false)
  const [editingPersonal, setEditingPersonal] = useState(null)
  const [detailsPersonal, setDetailsPersonal] = useState(null)
  const [deletingPersonal, setDeletingPersonal] = useState(null)
  const [bulkDeletePersonalOpen, setBulkDeletePersonalOpen] = useState(false)

  const [teamFormOpen, setTeamFormOpen] = useState(false)
  const [editingTeamTask, setEditingTeamTask] = useState(null)
  const [detailsTeamTask, setDetailsTeamTask] = useState(null)
  const [deletingTeamTask, setDeletingTeamTask] = useState(null)
  const [bulkDeleteTeamOpen, setBulkDeleteTeamOpen] = useState(false)

  const isPersonal = scopeTab === 'personal'
  const active = isPersonal ? personal : team
  const activeMutating = isPersonal ? personalMutating : teamMutating

  const personalProjectMap = useMemo(
    () => new Map(personalProjects.map((p) => [p.id, p])),
    [personalProjects]
  )
  const teamProjectMap = useMemo(
    () => new Map(teamProjects.map((p) => [p.id, p])),
    [teamProjects]
  )
  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams])

  const visibleTaskIdSet = useMemo(
    () => new Set(active.tasks.map((t) => t.id)),
    [active.tasks]
  )
  const effectiveSelectedIds = useMemo(
    () => selectedIds.filter((id) => visibleTaskIdSet.has(id)),
    [selectedIds, visibleTaskIdSet]
  )

  const allVisibleSelected =
    active.tasks.length > 0 && effectiveSelectedIds.length === active.tasks.length

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds([])
    } else {
      setSelectedIds(active.tasks.map((t) => t.id))
    }
  }

  const toggleSelectOne = (taskId) => {
    setSelectedIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    )
  }

  const hasActiveFilters = isPersonal
    ? Boolean(personal.searchInput.trim()) ||
      personal.statusFilter !== 'all' ||
      personal.priorityFilter !== 'all' ||
      personal.dueFilter !== 'all' ||
      personal.projectFilter !== 'all'
    : Boolean(team.searchInput.trim()) ||
      team.teamFilter !== 'all' ||
      team.statusFilter !== 'all' ||
      team.priorityFilter !== 'all' ||
      team.dueFilter !== 'all' ||
      team.projectFilter !== 'all' ||
      team.assigneeFilter !== 'all'

  const handleToggleComplete = async (task) => {
    if (activeMutating) return
    try {
      if (isPersonal) {
        if (task.status === 'completed') {
          await reopenPersonal(task.id)
          toast.success('Task reopened')
        } else {
          await completePersonal(task.id)
          toast.success('Task completed')
        }
      } else {
        setTeamMutating(true)
        if (task.status === 'completed') {
          await reopenTeamTask(task.id)
          toast.success('Team task reopened')
        } else {
          await completeTeamTask(task.id)
          toast.success('Team task completed')
        }
        notifyTeamDataChanged()
      }
    } catch (err) {
      toast.error(toFriendlyTaskError(err, 'Unable to update task status.'))
    } finally {
      if (!isPersonal) setTeamMutating(false)
    }
  }

  const handleBulkStatus = async (nextStatus) => {
    if (effectiveSelectedIds.length === 0 || activeMutating) return
    try {
      if (isPersonal) {
        const { succeededIds, failedIds } = await bulkUpdatePersonal(effectiveSelectedIds, {
          status: nextStatus,
        })
        setSelectedIds([])
        if (failedIds.length > 0) {
          toast.warning(`Updated ${succeededIds.length} task(s); ${failedIds.length} failed.`)
        } else {
          toast.success(`Updated ${succeededIds.length} task(s)`)
        }
      } else {
        setTeamMutating(true)
        const { succeededIds, failedIds } = await bulkUpdateTeamTasks(effectiveSelectedIds, {
          status: nextStatus,
        })
        setSelectedIds([])
        notifyTeamDataChanged()
        if (failedIds.length > 0) {
          toast.warning(
            `Updated ${succeededIds.length} task(s); ${failedIds.length} skipped due to permissions.`
          )
        } else {
          toast.success(`Updated ${succeededIds.length} team task(s)`)
        }
      }
    } catch (err) {
      toast.error(toFriendlyTaskError(err, 'Bulk update failed.'))
    } finally {
      if (!isPersonal) setTeamMutating(false)
    }
  }

  const handleBulkPriority = async (nextPriority) => {
    if (!nextPriority || effectiveSelectedIds.length === 0 || activeMutating) return
    try {
      if (isPersonal) {
        const { succeededIds, failedIds } = await bulkUpdatePersonal(effectiveSelectedIds, {
          priority: nextPriority,
        })
        setSelectedIds([])
        if (failedIds.length > 0) {
          toast.warning(`Updated ${succeededIds.length} task(s); ${failedIds.length} failed.`)
        } else {
          toast.success(`Updated priority on ${succeededIds.length} task(s)`)
        }
      } else {
        setTeamMutating(true)
        const { succeededIds, failedIds } = await bulkUpdateTeamTasks(effectiveSelectedIds, {
          priority: nextPriority,
        })
        setSelectedIds([])
        notifyTeamDataChanged()
        if (failedIds.length > 0) {
          toast.warning(
            `Updated ${succeededIds.length} task(s); ${failedIds.length} skipped due to permissions.`
          )
        } else {
          toast.success(`Updated priority on ${succeededIds.length} team task(s)`)
        }
      }
    } catch (err) {
      toast.error(toFriendlyTaskError(err, 'Bulk priority update failed.'))
    } finally {
      if (!isPersonal) setTeamMutating(false)
    }
  }

  const handleConfirmDeleteSingle = async () => {
    if (isPersonal) {
      if (!deletingPersonal || personalMutating) return
      try {
        await deletePersonal(deletingPersonal.id)
        toast.success('Personal task deleted permanently')
        setSelectedIds((prev) => prev.filter((id) => id !== deletingPersonal.id))
      } catch (err) {
        toast.error(err?.message || 'Failed to delete task.')
        personal.refresh()
      }
    } else {
      if (!deletingTeamTask || teamMutating) return
      setTeamMutating(true)
      try {
        await deleteTeamTask(deletingTeamTask.id)
        notifyTeamDataChanged()
        toast.success('Team task deleted permanently')
        setSelectedIds((prev) => prev.filter((id) => id !== deletingTeamTask.id))
      } catch (err) {
        toast.error(toFriendlyTaskError(err, 'Failed to delete team task.'))
        team.refresh()
      } finally {
        setTeamMutating(false)
      }
    }
  }

  const handleConfirmBulkDelete = async () => {
    if (effectiveSelectedIds.length === 0 || activeMutating) return
    try {
      if (isPersonal) {
        const { succeededIds, failedIds } = await bulkDeletePersonal(effectiveSelectedIds)
        setSelectedIds([])
        if (failedIds.length > 0) {
          toast.warning(`Deleted ${succeededIds.length} task(s); ${failedIds.length} failed.`)
        } else {
          toast.success(`Deleted ${succeededIds.length} personal task(s)`)
        }
      } else {
        setTeamMutating(true)
        const { succeededIds, failedIds } = await bulkDeleteTeamTasks(effectiveSelectedIds)
        setSelectedIds([])
        notifyTeamDataChanged()
        if (failedIds.length > 0) {
          toast.warning(
            `Deleted ${succeededIds.length} task(s); ${failedIds.length} skipped due to permissions.`
          )
        } else {
          toast.success(`Deleted ${succeededIds.length} team task(s)`)
        }
      }
    } catch (err) {
      toast.error(toFriendlyTaskError(err, 'Bulk delete failed.'))
    } finally {
      if (!isPersonal) setTeamMutating(false)
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="My Tasks"
        description={
          isPersonal
            ? 'Private personal tasks stored securely in Supabase.'
            : 'Collaborative team tasks with assignments, comments, and role-based permissions.'
        }
        badge={<Badge tone="success">{active.totalCount} live</Badge>}
        actions={
          <>
            <Tabs
              activeTab={scopeTab}
              onChange={(val) => {
                setScopeTab(val)
                setSelectedIds([])
              }}
              tabs={[
                { value: 'personal', label: 'Personal (Live)', count: personal.totalCount },
                { value: 'team', label: 'Team (Live)', count: team.totalCount },
              ]}
            />
            <Tabs
              activeTab={viewMode}
              onChange={setViewMode}
              tabs={[
                { value: 'list', label: 'List', icon: LayoutList },
                { value: 'table', label: 'Table', icon: Table2 },
              ]}
            />
            <Button
              variant="outline"
              size="icon"
              onClick={active.refresh}
              disabled={active.isLoading}
              aria-label="Refresh tasks"
            >
              <RefreshCw className={`h-4 w-4 ${active.isLoading ? 'animate-spin' : ''}`} />
            </Button>
            {isPersonal ? (
              <Button
                onClick={() => {
                  setEditingPersonal(null)
                  setPersonalFormOpen(true)
                }}
              >
                <Plus className="h-4 w-4" />
                Add Task
              </Button>
            ) : (
              teams.length > 0 && (
                <Button
                  onClick={() => {
                    setEditingTeamTask(null)
                    setTeamFormOpen(true)
                  }}
                >
                  <Plus className="h-4 w-4" />
                  Add Team Task
                </Button>
              )
            )}
          </>
        }
      />

      {/* Filters Toolbar */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          <SearchInput
            value={active.searchInput}
            onChange={active.setSearchInput}
            placeholder="Search title or notes..."
            ariaLabel="Search tasks"
          />

          {!isPersonal && (
            <Select
              aria-label="Filter by team"
              value={team.teamFilter}
              onChange={(e) => team.setTeamFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Joined Teams' },
                ...teams.map((t) => ({ value: t.id, label: `Team: ${t.name}` })),
              ]}
            />
          )}

          <Select
            aria-label="Filter by status"
            value={active.statusFilter}
            onChange={(e) => active.setStatusFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Statuses' },
              { value: 'todo', label: 'To Do' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'completed', label: 'Completed' },
            ]}
          />

          <Select
            aria-label="Filter by priority"
            value={active.priorityFilter}
            onChange={(e) => active.setPriorityFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Priorities' },
              { value: 'urgent', label: 'Urgent' },
              { value: 'high', label: 'High' },
              { value: 'medium', label: 'Medium' },
              { value: 'low', label: 'Low' },
            ]}
          />

          <Select
            aria-label="Filter by due date"
            value={active.dueFilter}
            onChange={(e) => active.setDueFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Any Due Date' },
              { value: 'overdue', label: 'Overdue' },
              { value: 'today', label: 'Due Today' },
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'no_due_date', label: 'No Due Date' },
            ]}
          />

          <Select
            aria-label="Filter by project"
            value={active.projectFilter}
            onChange={(e) => active.setProjectFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Projects' },
              { value: 'none', label: 'No Project' },
              ...(isPersonal ? personalProjects : teamProjects).map((p) => ({
                value: p.id,
                label: p.name,
              })),
            ]}
          />

          {!isPersonal && (
            <Select
              aria-label="Filter by assignment"
              value={team.assigneeFilter}
              onChange={(e) => team.setAssigneeFilter(e.target.value)}
              options={[
                { value: 'all', label: 'All Assignees' },
                { value: 'assigned_to_me', label: 'Assigned to Me' },
                { value: 'unassigned', label: 'Unassigned' },
              ]}
            />
          )}

          <Select
            aria-label="Sort tasks"
            value={active.sortBy}
            onChange={(e) => active.setSortBy(e.target.value)}
            options={[
              { value: 'newest', label: 'Sort: Newest First' },
              { value: 'oldest', label: 'Sort: Oldest First' },
              { value: 'due_date', label: 'Sort: Due Date' },
              { value: 'priority', label: 'Sort: Priority' },
              { value: 'title', label: 'Sort: Title (A-Z)' },
              { value: 'updated', label: 'Sort: Recently Updated' },
            ]}
          />
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex justify-end">
            <Button variant="ghost" size="sm" onClick={active.resetFilters}>
              Reset Filters
            </Button>
          </div>
        )}
      </Card>

      {/* Bulk Action Bar */}
      {effectiveSelectedIds.length > 0 && (
        <Card className="flex flex-wrap items-center justify-between gap-3 border-primary-500/30 bg-primary-500/5 px-4 py-3">
          <span className="text-sm font-semibold">
            {effectiveSelectedIds.length} task{effectiveSelectedIds.length === 1 ? '' : 's'} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={activeMutating}
              onClick={() => handleBulkStatus('completed')}
            >
              Mark Completed
            </Button>
            <div className="w-full sm:w-36">
              <Select
                aria-label="Bulk change status"
                value=""
                disabled={activeMutating}
                onChange={(e) => {
                  if (e.target.value) handleBulkStatus(e.target.value)
                }}
                options={[
                  { value: '', label: 'Set Status...' },
                  { value: 'todo', label: 'To Do' },
                  { value: 'in_progress', label: 'In Progress' },
                  { value: 'completed', label: 'Completed' },
                ]}
              />
            </div>
            <div className="w-full sm:w-36">
              <Select
                aria-label="Bulk change priority"
                value=""
                disabled={activeMutating}
                onChange={(e) => {
                  if (e.target.value) handleBulkPriority(e.target.value)
                }}
                options={[
                  { value: '', label: 'Set Priority...' },
                  { value: 'low', label: 'Low' },
                  { value: 'medium', label: 'Medium' },
                  { value: 'high', label: 'High' },
                  { value: 'urgent', label: 'Urgent' },
                ]}
              />
            </div>
            <Button
              size="sm"
              variant="danger"
              disabled={activeMutating}
              onClick={() =>
                isPersonal ? setBulkDeletePersonalOpen(true) : setBulkDeleteTeamOpen(true)
              }
            >
              <Trash2 className="h-3.5 w-3.5" />
              Delete
            </Button>
          </div>
        </Card>
      )}

      {/* Error State */}
      {active.error && (
        <Card className="border-red-500/30 bg-red-500/5 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
              <div>
                <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                  Unable to load tasks
                </p>
                <p className="text-xs text-[var(--text-secondary)]">{active.error}</p>
              </div>
            </div>
            {active.isAuthError ? (
              <Button size="sm" variant="danger" onClick={signOut}>
                Sign In Again
              </Button>
            ) : (
              <Button size="sm" variant="outline" onClick={active.refresh}>
                Retry
              </Button>
            )}
          </div>
        </Card>
      )}

      {/* Loading / Empty / List / Table */}
      {active.isLoading ? (
        <Card className="space-y-3 p-5">
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
        </Card>
      ) : active.tasks.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title={
            hasActiveFilters
              ? 'No matching tasks'
              : isPersonal
                ? 'No personal tasks yet'
                : teams.length === 0
                  ? 'Join or create a team first'
                  : 'No team tasks yet'
          }
          description={
            hasActiveFilters
              ? 'Try adjusting or resetting your search and filters.'
              : isPersonal
                ? 'Create your first private personal task stored in Supabase.'
                : teams.length === 0
                  ? 'Create a team on the Teams page to collaborate on shared tasks.'
                  : 'Create a shared team task to start collaborating.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" onClick={active.resetFilters}>
                Reset Filters
              </Button>
            ) : isPersonal ? (
              <Button
                onClick={() => {
                  setEditingPersonal(null)
                  setPersonalFormOpen(true)
                }}
              >
                <Plus className="h-4 w-4" />
                Create Personal Task
              </Button>
            ) : teams.length > 0 ? (
              <Button
                onClick={() => {
                  setEditingTeamTask(null)
                  setTeamFormOpen(true)
                }}
              >
                <Plus className="h-4 w-4" />
                Create Team Task
              </Button>
            ) : null
          }
        />
      ) : viewMode === 'list' ? (
        <Card className="divide-y divide-[var(--border-subtle)]">
          <div className="flex items-center justify-between bg-[var(--bg-surface-muted)]/40 px-4 py-2.5 sm:px-5">
            <Checkbox
              label={`Select all on page (${active.tasks.length})`}
              checked={allVisibleSelected}
              onChange={toggleSelectAll}
            />
            <span className="text-xs text-[var(--text-muted)]">
              Showing {active.tasks.length} of {active.totalCount}
            </span>
          </div>

          <AnimatePresence initial={false}>
            {active.tasks.map((task) => {
              const project = task.projectId
                ? (isPersonal ? personalProjectMap : teamProjectMap).get(task.projectId)
                : null
              const taskTeam = !isPersonal ? teamMap.get(task.teamId) : null
              const overdue = isOverdue(task.dueDate, task.status, todayIso)
              const isSelected = effectiveSelectedIds.includes(task.id)

              const canToggle = isPersonal
                ? true
                : canUpdateTeamTaskStatus(taskTeam?.role, task, user?.id)
              const canEdit = isPersonal
                ? true
                : canEditFullTeamTask(taskTeam?.role, task.ownerId, user?.id)
              const canDelete = isPersonal
                ? true
                : canDeleteTeamTask(taskTeam?.role, task.ownerId, user?.id)

              return (
                <motion.div
                  key={task.id}
                  layout
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, x: -12 }}
                  transition={{ duration: 0.34, ease: [0.22, 1, 0.36, 1] }}
                  className="tf-row-interactive flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                <div className="flex items-start gap-3 min-w-0">
                  <Checkbox
                    aria-label={`Select ${task.title}`}
                    checked={isSelected}
                    onChange={() => toggleSelectOne(task.id)}
                  />

                  <button
                    type="button"
                    disabled={activeMutating || !canToggle}
                    onClick={() => handleToggleComplete(task)}
                    aria-label={
                      task.status === 'completed'
                        ? `Reopen ${task.title}`
                        : `Complete ${task.title}`
                    }
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition ${
                      task.status === 'completed'
                        ? 'border-emerald-500 bg-emerald-500 text-white'
                        : 'border-[var(--border-subtle)] text-transparent hover:border-primary-500'
                    } ${!canToggle ? 'opacity-40 cursor-not-allowed' : ''}`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  </button>

                  <div className="min-w-0">
                    <button
                      type="button"
                      onClick={() =>
                        isPersonal ? setDetailsPersonal(task) : setDetailsTeamTask(task)
                      }
                      className={`text-left text-sm font-semibold hover:text-primary-600 dark:hover:text-primary-400 ${
                        task.status === 'completed' ? 'line-through opacity-60' : ''
                      }`}
                    >
                      {task.title}
                    </button>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-[var(--text-muted)]">
                      {!isPersonal && taskTeam && (
                        <Badge tone="primary">{taskTeam.name}</Badge>
                      )}
                      {project ? (
                        <span className="inline-flex items-center gap-1.5 font-medium text-[var(--text-secondary)]">
                          <span
                            className="h-2 w-2 rounded-full"
                            style={{ backgroundColor: project.color }}
                          />
                          {project.name}
                        </span>
                      ) : (
                        <span>No project</span>
                      )}
                      <span>·</span>
                      <span className={overdue ? 'font-medium text-red-500' : ''}>
                        {overdue ? 'Overdue · ' : ''}
                        {formatShortDate(task.dueDate)}
                      </span>
                      {!isPersonal && task.assigneeIds?.length > 0 && (
                        <>
                          <span>·</span>
                          <span>{task.assigneeIds.length} assigned</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                  <div className="flex items-center gap-2">
                    <PriorityBadge priority={task.priority} />
                    <StatusBadge status={task.status} />
                  </div>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`View ${task.title}`}
                      onClick={() =>
                        isPersonal ? setDetailsPersonal(task) : setDetailsTeamTask(task)
                      }
                    >
                      <Eye className="h-4 w-4" />
                    </Button>
                    {canEdit && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Edit ${task.title}`}
                        onClick={() => {
                          if (isPersonal) {
                            setEditingPersonal(task)
                            setPersonalFormOpen(true)
                          } else {
                            setEditingTeamTask(task)
                            setTeamFormOpen(true)
                          }
                        }}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Delete ${task.title}`}
                        onClick={() =>
                          isPersonal ? setDeletingPersonal(task) : setDeletingTeamTask(task)
                        }
                        className="text-red-500 hover:bg-red-500/10 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                </div>
              </motion.div>
            )
          })}
          </AnimatePresence>
        </Card>
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 text-xs uppercase text-[var(--text-muted)]">
                <tr>
                  <th className="w-10 px-4 py-3">
                    <Checkbox
                      aria-label="Select all on page"
                      checked={allVisibleSelected}
                      onChange={toggleSelectAll}
                    />
                  </th>
                  <th className="px-4 py-3 font-semibold">Task</th>
                  {!isPersonal && <th className="px-4 py-3 font-semibold">Team</th>}
                  <th className="px-4 py-3 font-semibold">Project</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 font-semibold">Priority</th>
                  <th className="px-4 py-3 font-semibold">Due</th>
                  <th className="px-4 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {active.tasks.map((task) => {
                  const project = task.projectId
                    ? (isPersonal ? personalProjectMap : teamProjectMap).get(task.projectId)
                    : null
                  const taskTeam = !isPersonal ? teamMap.get(task.teamId) : null
                  const overdue = isOverdue(task.dueDate, task.status, todayIso)
                  const isSelected = effectiveSelectedIds.includes(task.id)
                  const canEdit = isPersonal
                    ? true
                    : canEditFullTeamTask(taskTeam?.role, task.ownerId, user?.id)
                  const canDelete = isPersonal
                    ? true
                    : canDeleteTeamTask(taskTeam?.role, task.ownerId, user?.id)

                  return (
                    <tr key={task.id} className="hover:bg-[var(--bg-surface-muted)]/30">
                      <td className="px-4 py-3">
                        <Checkbox
                          aria-label={`Select ${task.title}`}
                          checked={isSelected}
                          onChange={() => toggleSelectOne(task.id)}
                        />
                      </td>
                      <td className="px-4 py-3 font-medium">
                        <button
                          type="button"
                          onClick={() =>
                            isPersonal ? setDetailsPersonal(task) : setDetailsTeamTask(task)
                          }
                          className="text-left hover:text-primary-600 dark:hover:text-primary-400"
                        >
                          {task.title}
                        </button>
                      </td>
                      {!isPersonal && (
                        <td className="px-4 py-3 text-xs">
                          <Badge tone="primary">{taskTeam?.name || 'Team'}</Badge>
                        </td>
                      )}
                      <td className="px-4 py-3 text-xs text-[var(--text-secondary)]">
                        {project?.name || 'No project'}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={task.status} />
                      </td>
                      <td className="px-4 py-3">
                        <PriorityBadge priority={task.priority} />
                      </td>
                      <td
                        className={`px-4 py-3 text-xs ${
                          overdue ? 'font-semibold text-red-500' : 'text-[var(--text-secondary)]'
                        }`}
                      >
                        {formatShortDate(task.dueDate)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          {canEdit && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => {
                                if (isPersonal) {
                                  setEditingPersonal(task)
                                  setPersonalFormOpen(true)
                                } else {
                                  setEditingTeamTask(task)
                                  setTeamFormOpen(true)
                                }
                              }}
                              aria-label="Edit task"
                            >
                              <Pencil className="h-4 w-4" />
                            </Button>
                          )}
                          {canDelete && (
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() =>
                                isPersonal ? setDeletingPersonal(task) : setDeletingTeamTask(task)
                              }
                              aria-label="Delete task"
                              className="text-red-500 hover:bg-red-500/10"
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Pagination Controls */}
      {!active.isLoading && active.totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-xs text-[var(--text-muted)]">
            Page {active.page} of {active.totalPages} ({active.totalCount} total)
          </p>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              disabled={active.page <= 1}
              onClick={() => active.setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft className="h-4 w-4" />
              Previous
            </Button>
            <Button
              variant="outline"
              size="sm"
              disabled={active.page >= active.totalPages}
              onClick={() => active.setPage((p) => Math.min(active.totalPages, p + 1))}
            >
              Next
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        </div>
      )}

      {/* Personal Task Modals */}
      <PersonalTaskFormModal
        open={personalFormOpen}
        onClose={() => setPersonalFormOpen(false)}
        task={editingPersonal}
      />

      <PersonalTaskDetailsModal
        open={Boolean(detailsPersonal)}
        task={detailsPersonal}
        projectName={
          detailsPersonal?.projectId ? personalProjectMap.get(detailsPersonal.projectId)?.name : ''
        }
        onClose={() => setDetailsPersonal(null)}
        onEdit={(t) => {
          setEditingPersonal(t)
          setPersonalFormOpen(true)
        }}
        onDelete={(t) => setDeletingPersonal(t)}
      />

      {/* Team Task Modals */}
      <TeamTaskFormModal
        open={teamFormOpen}
        onClose={() => setTeamFormOpen(false)}
        task={editingTeamTask}
        teams={teams}
        defaultTeamId={team.teamFilter !== 'all' ? team.teamFilter : ''}
      />

      <TeamTaskDetailsModal
        open={Boolean(detailsTeamTask)}
        task={detailsTeamTask}
        teamName={detailsTeamTask ? teamMap.get(detailsTeamTask.teamId)?.name : ''}
        teamRole={detailsTeamTask ? teamMap.get(detailsTeamTask.teamId)?.role : null}
        projectName={
          detailsTeamTask?.projectId ? teamProjectMap.get(detailsTeamTask.projectId)?.name : ''
        }
        onClose={() => setDetailsTeamTask(null)}
        onEdit={(t) => {
          setEditingTeamTask(t)
          setTeamFormOpen(true)
        }}
        onDelete={(t) => setDeletingTeamTask(t)}
      />

      {/* Delete Confirmations */}
      <ConfirmDialog
        open={Boolean(deletingPersonal || deletingTeamTask)}
        onClose={() => {
          setDeletingPersonal(null)
          setDeletingTeamTask(null)
        }}
        title={isPersonal ? 'Delete Personal Task' : 'Delete Team Task'}
        message={`Are you sure you want to permanently delete "${(deletingPersonal || deletingTeamTask)?.title}"? This action cannot be undone.`}
        confirmLabel="Delete Permanently"
        onConfirm={handleConfirmDeleteSingle}
      />

      <ConfirmDialog
        open={bulkDeletePersonalOpen || bulkDeleteTeamOpen}
        onClose={() => {
          setBulkDeletePersonalOpen(false)
          setBulkDeleteTeamOpen(false)
        }}
        title="Delete Selected Tasks"
        message={`Are you sure you want to permanently delete ${effectiveSelectedIds.length} selected task(s)? This action cannot be undone.`}
        confirmLabel="Delete Selected"
        onConfirm={handleConfirmBulkDelete}
      />
    </div>
  )
}
