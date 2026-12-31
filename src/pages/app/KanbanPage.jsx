import { useState } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AlertCircle, Calendar, GripVertical, Plus, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import {
  AvatarGroup,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  PageHeader,
  PriorityBadge,
  SearchInput,
  Select,
  Skeleton,
} from '../../components/common'
import { PersonalTaskDetailsModal } from '../../features/tasks/PersonalTaskDetailsModal'
import { PersonalTaskFormModal } from '../../features/tasks/PersonalTaskFormModal'
import { TeamTaskDetailsModal } from '../../features/tasks/TeamTaskDetailsModal'
import { TeamTaskFormModal } from '../../features/tasks/TeamTaskFormModal'
import { useAuth } from '../../hooks/useAuth'
import { useKanban } from '../../hooks/useKanban'
import { useTaskMutations } from '../../hooks/useTaskMutations'
import { useWorkspace } from '../../hooks/useWorkspace'
import { computeInitials } from '../../services/profileService'
import { deleteTeamTask, toFriendlyTaskError } from '../../services/taskService'
import { notifyTeamDataChanged } from '../../utils/dataEvents'
import { formatShortDate, getTodayInTimezone, isOverdue } from '../../utils/dateUtils'

const COLUMNS = [
  { id: 'todo', title: 'To Do', dotColor: '#6366F1' },
  { id: 'in_progress', title: 'In Progress', dotColor: '#F59E0B' },
  { id: 'completed', title: 'Completed', dotColor: '#10B981' },
]

function SortableTaskCard({
  task,
  canMove,
  isPending,
  todayIso,
  project,
  team,
  assignees,
  onSelect,
  onQuickMove,
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    disabled: !canMove || isPending,
    data: { status: task.status },
  })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const overdue = isOverdue(task.dueDate, task.status, todayIso)

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`tf-card rounded-xl p-3.5 transition-all duration-150 ease-out ${
        isDragging
          ? 'scale-[1.02] opacity-40 ring-2 ring-[#FF9078]'
          : isPending
            ? 'opacity-70'
            : 'hover:-translate-y-0.5 hover:border-[#202124] hover:shadow-[0_4px_0_0_#202124] dark:hover:border-[#fff9ed] dark:hover:shadow-[0_4px_0_0_#0b100c]'
      }`}
    >
      <div className="mb-2 flex items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <PriorityBadge priority={task.priority} />
          <Badge tone={task.isPersonal ? 'secondary' : 'primary'}>
            {task.isPersonal ? 'Personal' : team?.name || 'Team'}
          </Badge>
        </div>

        {canMove && (
          <button
            type="button"
            {...attributes}
            {...listeners}
            disabled={isPending}
            aria-label={`Drag ${task.title}`}
            className="cursor-grab rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] active:cursor-grabbing disabled:opacity-40"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() => onSelect(task)}
        className="text-left text-sm font-semibold leading-snug hover:text-primary-600 dark:hover:text-primary-400"
      >
        {task.title}
      </button>

      {project && (
        <p className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-muted)]">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: project.color }} />
          {project.name}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 border-t border-[var(--border-subtle)] pt-2.5">
        <span
          className={`inline-flex items-center gap-1 text-xs ${
            overdue ? 'font-medium text-red-500' : 'text-[var(--text-muted)]'
          }`}
        >
          <Calendar className="h-3.5 w-3.5" />
          {overdue ? 'Overdue · ' : ''}
          {formatShortDate(task.dueDate)}
        </span>

        <div className="flex items-center gap-2">
          {assignees.length > 0 && <AvatarGroup users={assignees} max={3} size="xs" />}
          {canMove && (
            <select
              aria-label={`Move ${task.title} to column`}
              value={task.status}
              disabled={isPending}
              onChange={(e) => onQuickMove(task.id, e.target.value)}
              className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/60 px-1.5 py-1 text-[11px] font-medium text-[var(--text-secondary)] focus:border-primary-500 focus:outline-none"
            >
              <option value="todo">To Do</option>
              <option value="in_progress">In Progress</option>
              <option value="completed">Completed</option>
            </select>
          )}
        </div>
      </div>
    </div>
  )
}

function KanbanColumn({
  column,
  tasks,
  todayIso,
  canMoveTask,
  pendingTaskIds,
  projectMap,
  teamMap,
  resolveAssignees,
  onAddTask,
  onSelectTask,
  onQuickMove,
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: column.id,
    data: { status: column.id },
  })

  return (
    <div
      ref={setNodeRef}
      className={`flex min-h-[260px] flex-col rounded-2xl border-[1.5px] p-3 transition-all duration-200 ease-out sm:p-3.5 lg:min-h-[420px] ${
        isOver
          ? 'scale-[1.01] border-[#FF9078] bg-[#FF9078]/10 shadow-[0_4px_0_0_#FF9078]'
          : 'border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/45'
      }`}
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full"
            style={{ backgroundColor: column.dotColor }}
          />
          <h2 className="text-sm font-semibold">{column.title}</h2>
          <Badge tone="neutral">{tasks.length}</Badge>
        </div>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => onAddTask(column.id)}
          aria-label={`Add task to ${column.title}`}
        >
          <Plus className="h-4 w-4" />
        </Button>
      </div>

      <SortableContext items={tasks.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        <div className="flex flex-1 flex-col gap-3">
          {tasks.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-[var(--border-subtle)] p-6 text-center text-xs text-[var(--text-muted)]">
              No tasks in {column.title}
            </div>
          ) : (
            tasks.map((task) => (
              <SortableTaskCard
                key={task.id}
                task={task}
                canMove={canMoveTask(task)}
                isPending={pendingTaskIds.has(task.id)}
                todayIso={todayIso}
                project={task.projectId ? projectMap.get(task.projectId) : null}
                team={task.teamId ? teamMap.get(task.teamId) : null}
                assignees={resolveAssignees(task)}
                onSelect={onSelectTask}
                onQuickMove={onQuickMove}
              />
            ))
          )}
        </div>
      </SortableContext>
    </div>
  )
}

export default function KanbanPage() {
  const { user, profile, signOut } = useAuth()
  const { activeTeam } = useWorkspace()
  const { deleteTask: deletePersonalTask } = useTaskMutations()
  const {
    tasks,
    columns,
    projects,
    projectMap,
    teams,
    teamMap,
    teamProfilesById,
    pendingTaskIds,
    activeWorkspaceId,
    setActiveWorkspaceId,
    searchInput,
    setSearchInput,
    projectFilter,
    setProjectFilter,
    assigneeFilter,
    setAssigneeFilter,
    priorityFilter,
    setPriorityFilter,
    dueFilter,
    setDueFilter,
    sortBy,
    setSortBy,
    resetFilters,
    canMoveTask,
    moveTask,
    isLoading,
    error,
    isAuthError,
    refresh,
  } = useKanban()

  const todayIso = getTodayInTimezone(profile?.timezone)
  const [activeTaskId, setActiveTaskId] = useState(null)

  const [personalFormOpen, setPersonalFormOpen] = useState(false)
  const [editingPersonal, setEditingPersonal] = useState(null)
  const [detailsPersonal, setDetailsPersonal] = useState(null)
  const [deletingPersonal, setDeletingPersonal] = useState(null)

  const [teamFormOpen, setTeamFormOpen] = useState(false)
  const [editingTeamTask, setEditingTeamTask] = useState(null)
  const [detailsTeamTask, setDetailsTeamTask] = useState(null)
  const [deletingTeamTask, setDeletingTeamTask] = useState(null)

  const [defaultColumnStatus, setDefaultColumnStatus] = useState('todo')

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  )

  const resolveAssignees = (task) => {
    if (!task?.assigneeIds?.length) return []
    return task.assigneeIds.map((uid) => {
      if (uid === user?.id) {
        const name = profile?.full_name || user?.email?.split('@')[0] || 'You'
        return {
          id: uid,
          name,
          initials: computeInitials(name, user?.email),
          avatarColor: profile?.avatar_color || '#6366F1',
        }
      }
      const teammate = teamProfilesById.get(uid)
      return {
        id: uid,
        name: teammate?.fullName || 'Team Member',
        initials: teammate?.initials || 'TM',
        avatarColor: teammate?.avatarColor || '#64748B',
      }
    })
  }

  const handleOpenAddForColumn = (colStatus) => {
    setDefaultColumnStatus(colStatus)
    if (activeTeam) {
      setEditingTeamTask(null)
      setTeamFormOpen(true)
    } else {
      setEditingPersonal(null)
      setPersonalFormOpen(true)
    }
  }

  const handleSelectTask = (task) => {
    if (task.isPersonal) {
      setDetailsPersonal(task)
    } else {
      setDetailsTeamTask(task)
    }
  }

  const handleQuickMove = async (taskId, nextStatus) => {
    try {
      await moveTask(taskId, nextStatus)
      const label = COLUMNS.find((c) => c.id === nextStatus)?.title || nextStatus
      toast.success(`Moved to ${label}`)
    } catch (err) {
      toast.error(err?.message || 'Unable to move task.')
    }
  }

  const handleDragStart = (event) => {
    setActiveTaskId(event.active.id)
  }

  const handleDragEnd = async (event) => {
    const { active, over } = event
    setActiveTaskId(null)
    if (!over) return

    const draggedTask = tasks.find((t) => t.id === active.id)
    if (!draggedTask) return

    const columnIds = COLUMNS.map((c) => c.id)
    let targetStatus = columnIds.includes(over.id) ? over.id : null
    let nextOrder = null

    if (!targetStatus) {
      const overTask = tasks.find((t) => t.id === over.id)
      if (!overTask) return
      targetStatus = overTask.status
      if (sortBy === 'kanban_order') {
        const targetCol = columns[targetStatus] || []
        const overIdx = targetCol.findIndex((t) => t.id === overTask.id)
        nextOrder = overIdx >= 0 ? overIdx : targetCol.length
      }
    } else if (sortBy === 'kanban_order' && targetStatus !== draggedTask.status) {
      nextOrder = (columns[targetStatus] || []).length
    }

    if (targetStatus === draggedTask.status && (nextOrder === null || nextOrder === draggedTask.kanbanOrder)) {
      return
    }

    try {
      await moveTask(draggedTask.id, targetStatus, nextOrder)
      if (targetStatus !== draggedTask.status) {
        const label = COLUMNS.find((c) => c.id === targetStatus)?.title || targetStatus
        toast.success(`Moved to ${label}`, { description: draggedTask.title })
      }
    } catch (err) {
      toast.error(err?.message || 'Unable to update task position.')
    }
  }

  const handleConfirmDelete = async () => {
    if (deletingPersonal) {
      try {
        await deletePersonalTask(deletingPersonal.id)
        toast.success('Personal task deleted')
      } catch (err) {
        toast.error(err?.message || 'Unable to delete task.')
      }
    } else if (deletingTeamTask) {
      try {
        await deleteTeamTask(deletingTeamTask.id)
        notifyTeamDataChanged()
        toast.success('Team task deleted')
      } catch (err) {
        toast.error(toFriendlyTaskError(err, 'Unable to delete team task.'))
      }
    }
  }

  const activeTask = tasks.find((t) => t.id === activeTaskId) || null
  const hasActiveFilters =
    Boolean(searchInput.trim()) ||
    projectFilter !== 'all' ||
    assigneeFilter !== 'all' ||
    priorityFilter !== 'all' ||
    dueFilter !== 'all'

  return (
    <div className="space-y-6">
      <PageHeader
        title="Kanban Board"
        description="Drag and drop live tasks across stages with optimistic updates and role protection."
        badge={<Badge tone="success">{tasks.length} live</Badge>}
        actions={
          <>
            <Button
              variant="outline"
              size="icon"
              onClick={refresh}
              disabled={isLoading}
              aria-label="Refresh Kanban board"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
            <Button onClick={() => handleOpenAddForColumn('todo')}>
              <Plus className="h-4 w-4" />
              {activeTeam ? 'Add Team Task' : 'Add Personal Task'}
            </Button>
          </>
        }
      />

      {/* Filters Toolbar */}
      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
          <SearchInput
            value={searchInput}
            onChange={setSearchInput}
            placeholder="Search task title..."
            ariaLabel="Search Kanban tasks"
          />

          <Select
            aria-label="Filter by workspace"
            value={activeWorkspaceId}
            onChange={(e) => {
              setActiveWorkspaceId(e.target.value)
              setProjectFilter('all')
            }}
            options={[
              { value: 'all', label: 'All Workspaces' },
              { value: 'personal', label: 'Personal Only' },
              ...teams.map((t) => ({ value: t.id, label: `Team: ${t.name}` })),
            ]}
          />

          <Select
            aria-label="Filter by project"
            value={projectFilter}
            onChange={(e) => setProjectFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Projects' },
              { value: 'none', label: 'No Project' },
              ...projects.map((p) => ({ value: p.id, label: p.name })),
            ]}
          />

          <Select
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            options={[
              { value: 'all', label: 'All Assignees' },
              { value: 'assigned_to_me', label: 'Assigned to Me' },
              { value: 'unassigned', label: 'Unassigned' },
            ]}
          />

          <Select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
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
            value={dueFilter}
            onChange={(e) => setDueFilter(e.target.value)}
            options={[
              { value: 'all', label: 'Any Due Date' },
              { value: 'overdue', label: 'Overdue' },
              { value: 'today', label: 'Due Today' },
              { value: 'upcoming', label: 'Upcoming' },
              { value: 'no_due_date', label: 'No Due Date' },
            ]}
          />

          <Select
            aria-label="Sort board cards"
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            options={[
              { value: 'kanban_order', label: 'Sort: Board Order' },
              { value: 'priority', label: 'Sort: Priority' },
              { value: 'due_date', label: 'Sort: Due Date' },
              { value: 'newest', label: 'Sort: Newest First' },
              { value: 'oldest', label: 'Sort: Oldest First' },
              { value: 'updated', label: 'Sort: Recently Updated' },
            ]}
          />
        </div>

        {hasActiveFilters && (
          <div className="mt-3 flex justify-end">
            <Button variant="ghost" size="sm" onClick={resetFilters}>
              Reset Filters
            </Button>
          </div>
        )}
      </Card>

      {error ? (
        <Card className="border-red-500/30 bg-red-500/5 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
              <div>
                <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                  Unable to load Kanban board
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
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <Skeleton className="h-[320px] rounded-2xl lg:h-[420px]" />
          <Skeleton className="h-[320px] rounded-2xl lg:h-[420px]" />
          <Skeleton className="h-[320px] rounded-2xl lg:h-[420px]" />
        </div>
      ) : tasks.length === 0 ? (
        <EmptyState
          icon={Calendar}
          title={hasActiveFilters ? 'No matching board tasks' : 'Your board is empty'}
          description={
            hasActiveFilters
              ? 'Try clearing your filters to view tasks.'
              : 'Create a personal or team task to start organizing on the Kanban board.'
          }
          action={
            hasActiveFilters ? (
              <Button variant="outline" onClick={resetFilters}>
                Reset Filters
              </Button>
            ) : (
              <Button onClick={() => handleOpenAddForColumn('todo')}>
                <Plus className="h-4 w-4" />
                Create Task
              </Button>
            )
          }
        />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCorners}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {COLUMNS.map((col) => (
              <KanbanColumn
                key={col.id}
                column={col}
                tasks={columns[col.id] || []}
                todayIso={todayIso}
                canMoveTask={canMoveTask}
                pendingTaskIds={pendingTaskIds}
                projectMap={projectMap}
                teamMap={teamMap}
                resolveAssignees={resolveAssignees}
                onAddTask={handleOpenAddForColumn}
                onSelectTask={handleSelectTask}
                onQuickMove={handleQuickMove}
              />
            ))}
          </div>

          <DragOverlay>
            {activeTask ? (
              <div className="tf-card w-[min(18rem,85vw)] rounded-xl border-primary-500 p-3.5 shadow-xl">
                <PriorityBadge priority={activeTask.priority} />
                <p className="mt-2 text-sm font-semibold">{activeTask.title}</p>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* Personal Task Modals */}
      <PersonalTaskFormModal
        open={personalFormOpen}
        onClose={() => setPersonalFormOpen(false)}
        task={editingPersonal}
        defaultStatus={defaultColumnStatus}
      />

      <PersonalTaskDetailsModal
        open={Boolean(detailsPersonal)}
        task={detailsPersonal}
        projectName={
          detailsPersonal?.projectId ? projectMap.get(detailsPersonal.projectId)?.name : ''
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
        defaultTeamId={activeTeam?.id || teams[0]?.id || ''}
        defaultStatus={defaultColumnStatus}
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
          setTeamFormOpen(true)
        }}
        onDelete={(t) => setDeletingTeamTask(t)}
      />

      <ConfirmDialog
        open={Boolean(deletingPersonal || deletingTeamTask)}
        onClose={() => {
          setDeletingPersonal(null)
          setDeletingTeamTask(null)
        }}
        title="Delete Task"
        message={`Are you sure you want to permanently delete "${(deletingPersonal || deletingTeamTask)?.title}"?`}
        confirmLabel="Delete Permanently"
        onConfirm={handleConfirmDelete}
      />
    </div>
  )
}
