import { useState } from 'react'
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
} from '@dnd-kit/core'
import {
  AlertCircle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  GripVertical,
  Plus,
  RefreshCw,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  ConfirmDialog,
  PageHeader,
  PriorityBadge,
  Skeleton,
  StatusBadge,
} from '../../components/common'
import { AnimatePresence, motion } from 'motion/react'
import { PersonalTaskDetailsModal } from '../../features/tasks/PersonalTaskDetailsModal'
import { PersonalTaskFormModal } from '../../features/tasks/PersonalTaskFormModal'
import { TeamTaskDetailsModal } from '../../features/tasks/TeamTaskDetailsModal'
import { TeamTaskFormModal } from '../../features/tasks/TeamTaskFormModal'
import { useAuth } from '../../hooks/useAuth'
import { useCalendarTasks } from '../../hooks/useCalendarTasks'
import { useTaskMutations } from '../../hooks/useTaskMutations'
import { useWorkspace } from '../../hooks/useWorkspace'
import { deleteTeamTask, toFriendlyTaskError } from '../../services/taskService'
import { notifyTeamDataChanged } from '../../utils/dataEvents'
import { formatShortDate, isOverdue } from '../../utils/dateUtils'

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

const PRIORITY_DOTS = {
  low: 'bg-slate-400',
  medium: 'bg-primary-500',
  high: 'bg-amber-500',
  urgent: 'bg-red-500',
}

function DraggableAgendaTask({
  task,
  canDrag,
  isPending,
  todayIso,
  teamName,
  onSelect,
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({
    id: task.id,
    disabled: !canDrag || isPending,
    data: { task },
  })

  const overdue = isOverdue(task.dueDate, task.status, todayIso)

  return (
    <div
      ref={setNodeRef}
      className={`rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 p-3 transition ${
        isDragging ? 'opacity-40' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <button
          type="button"
          onClick={() => onSelect(task)}
          className={`text-left text-sm font-semibold hover:text-primary-600 dark:hover:text-primary-400 ${
            task.status === 'completed' ? 'line-through opacity-60' : ''
          }`}
        >
          {task.title}
        </button>

        {canDrag && (
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label={`Drag ${task.title} to another date`}
            title="Drag onto a calendar date to reschedule"
            className="cursor-grab rounded p-1 text-[var(--text-muted)] hover:bg-[var(--bg-surface-muted)] active:cursor-grabbing"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <PriorityBadge priority={task.priority} />
        <StatusBadge status={task.status} />
        <Badge tone={task.isPersonal ? 'secondary' : 'primary'}>
          {task.isPersonal ? 'Personal' : teamName || 'Team'}
        </Badge>
        {overdue && <Badge tone="danger">Overdue</Badge>}
      </div>
    </div>
  )
}

function DroppableCalendarCell({
  cell,
  dayTasks,
  isSelected,
  todayIso,
  onSelectDate,
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: `day:${cell.iso}`,
    data: { iso: cell.iso },
  })

  const isTodayCell = cell.iso === todayIso

  return (
    <button
      ref={setNodeRef}
      type="button"
      onClick={() => onSelectDate(cell.iso)}
      className={`flex min-h-12 flex-col items-start justify-between rounded-lg border p-1 text-left transition-all duration-150 ease-out sm:min-h-24 sm:rounded-xl sm:p-2 ${
        isOver
          ? 'scale-[1.02] border-[#FF9078] bg-[#FF9078]/20 ring-2 ring-[#FF9078]/50'
          : isSelected
            ? 'border-[#202124] bg-[#FF9078]/15 shadow-[0_2px_0_0_#202124] dark:border-[#fff9ed]'
            : 'border-[var(--border-subtle)] hover:-translate-y-0.5 hover:border-[#202124] dark:hover:border-[#fff9ed]'
      } ${!cell.isCurrentMonth ? 'opacity-45' : ''}`}
    >
      <span
        className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
          isTodayCell ? 'tf-gradient-bg text-white' : 'text-[var(--text-primary)]'
        }`}
      >
        {cell.dayNumber}
      </span>

      {dayTasks.length > 0 && (
        <div className="mt-1 flex w-full flex-col gap-0.5">
          {/* Compact dots on small screens */}
          <div className="flex flex-wrap items-center gap-1 sm:hidden">
            {dayTasks.slice(0, 3).map((t) => (
              <span
                key={t.id}
                className={`h-1.5 w-1.5 rounded-full ${
                  PRIORITY_DOTS[t.priority] || PRIORITY_DOTS.medium
                }`}
              />
            ))}
          </div>

          {/* Readable mini-labels on tablet/desktop */}
          <div className="hidden w-full space-y-0.5 sm:block">
            {dayTasks.slice(0, 2).map((t) => (
              <div
                key={t.id}
                className={`flex items-center gap-1 truncate rounded px-1 py-0.5 text-[10px] font-medium ${
                  t.status === 'completed'
                    ? 'bg-emerald-500/10 text-emerald-700 line-through dark:text-emerald-300'
                    : isOverdue(t.dueDate, t.status, todayIso)
                      ? 'bg-red-500/10 text-red-700 dark:text-red-300'
                      : 'bg-[var(--bg-surface-muted)] text-[var(--text-primary)]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                    PRIORITY_DOTS[t.priority] || PRIORITY_DOTS.medium
                  }`}
                />
                <span className="truncate">{t.title}</span>
              </div>
            ))}
            {dayTasks.length > 2 && (
              <span className="block px-1 text-[10px] font-semibold text-[var(--text-muted)]">
                +{dayTasks.length - 2} more
              </span>
            )}
          </div>
        </div>
      )}
    </button>
  )
}

export default function CalendarPage() {
  const { signOut } = useAuth()
  const { activeTeam, teams } = useWorkspace()
  const { deleteTask: deletePersonalTask } = useTaskMutations()

  const [viewYear, setViewYear] = useState(() => new Date().getFullYear())
  const [viewMonth, setViewMonth] = useState(() => new Date().getMonth())
  const [selectedISO, setSelectedISO] = useState(() => {
    const d = new Date()
    const y = d.getFullYear()
    const m = String(d.getMonth() + 1).padStart(2, '0')
    const day = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${day}`
  })

  const {
    grid,
    tasks,
    tasksByDate,
    undatedTasks,
    todayIso,
    projectMap,
    teamMap,
    pendingTaskIds,
    canRescheduleTask,
    rescheduleTask,
    isLoading,
    error,
    isAuthError,
    refresh,
  } = useCalendarTasks(viewYear, viewMonth)

  const [activeDragTask, setActiveDragTask] = useState(null)

  const [personalFormOpen, setPersonalFormOpen] = useState(false)
  const [editingPersonal, setEditingPersonal] = useState(null)
  const [detailsPersonal, setDetailsPersonal] = useState(null)
  const [deletingPersonal, setDeletingPersonal] = useState(null)

  const [teamFormOpen, setTeamFormOpen] = useState(false)
  const [editingTeamTask, setEditingTeamTask] = useState(null)
  const [detailsTeamTask, setDetailsTeamTask] = useState(null)
  const [deletingTeamTask, setDeletingTeamTask] = useState(null)

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } })
  )

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(new Date(viewYear, viewMonth, 1))

  const selectedDayTasks = tasksByDate[selectedISO] || []

  const goPrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((y) => y - 1)
      setViewMonth(11)
    } else {
      setViewMonth((m) => m - 1)
    }
  }

  const goNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1)
      setViewMonth(0)
    } else {
      setViewMonth((m) => m + 1)
    }
  }

  const jumpToday = () => {
    const [y, m] = todayIso.split('-').map(Number)
    if (y && m) {
      setViewYear(y)
      setViewMonth(m - 1)
    }
    setSelectedISO(todayIso)
  }

  const openCreateForSelectedDate = () => {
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

  const handleDragStart = (event) => {
    setActiveDragTask(event.active.data?.current?.task || null)
  }

  const handleDragEnd = async (event) => {
    const { active, over } = event
    setActiveDragTask(null)
    if (!over) return

    const overId = String(over.id || '')
    if (!overId.startsWith('day:')) return
    const nextDueDate = overId.slice(4)

    try {
      await rescheduleTask(active.id, nextDueDate)
      setSelectedISO(nextDueDate)
      toast.success(`Rescheduled to ${formatShortDate(nextDueDate)}`)
    } catch (err) {
      toast.error(err?.message || 'Unable to reschedule task.')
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

  return (
    <div className="space-y-6">
      <PageHeader
        title="Calendar"
        description="View real task deadlines by month and drag authorized tasks onto dates to reschedule."
        badge={<Badge tone="success">{tasks.length} scheduled</Badge>}
        actions={
          <>
            <Button
              variant="outline"
              size="icon"
              onClick={refresh}
              disabled={isLoading}
              aria-label="Refresh calendar"
            >
              <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
            <Button onClick={openCreateForSelectedDate}>
              <Plus className="h-4 w-4" />
              Add Task ({formatShortDate(selectedISO)})
            </Button>
          </>
        }
      />

      {error && (
        <Card className="border-red-500/30 bg-red-500/5 p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
              <div>
                <p className="text-sm font-semibold text-red-600 dark:text-red-400">
                  Unable to load calendar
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
      )}

      <DndContext sensors={sensors} onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="grid gap-6 lg:grid-cols-3">
          {/* Monthly Calendar Grid */}
          <Card className="lg:col-span-2">
            <CardHeader>
              <div className="flex w-full flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CalendarIcon className="h-4 w-4 text-primary-500" />
                  <CardTitle>{monthLabel}</CardTitle>
                </div>
                <div className="flex items-center gap-1.5">
                  <Button variant="outline" size="sm" onClick={jumpToday}>
                    Today
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={goPrevMonth}
                    aria-label="Previous month"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="outline"
                    size="icon"
                    onClick={goNextMonth}
                    aria-label="Next month"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="p-2.5 sm:p-5">
              {isLoading ? (
                <Skeleton className="h-[340px] w-full rounded-xl sm:h-[460px]" />
              ) : (
                <>
                  <div className="grid grid-cols-7 gap-0.5 text-center text-[11px] font-semibold text-[var(--text-muted)] sm:gap-1 sm:text-xs">
                    {WEEKDAYS.map((day) => (
                      <div key={day} className="py-1.5 sm:py-2">
                        <span className="sm:hidden">{day.slice(0, 2)}</span>
                        <span className="hidden sm:inline">{day}</span>
                      </div>
                    ))}
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.div
                      key={`${viewYear}-${viewMonth}`}
                      initial={{ opacity: 0, x: 10 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: -10 }}
                      transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                      className="grid grid-cols-7 gap-0.5 sm:gap-1"
                    >
                      {grid.map((cell) => (
                        <DroppableCalendarCell
                          key={cell.iso}
                          cell={cell}
                          dayTasks={tasksByDate[cell.iso] || []}
                          isSelected={cell.iso === selectedISO}
                          todayIso={todayIso}
                          onSelectDate={setSelectedISO}
                        />
                      ))}
                    </motion.div>
                  </AnimatePresence>
                </>
              )}
            </CardContent>
          </Card>

          {/* Selected Day & Undated Tasks */}
          <div className="space-y-6">
            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Selected Day</CardTitle>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {formatShortDate(selectedISO)}
                  </p>
                </div>
                <Badge tone="primary">{selectedDayTasks.length} due</Badge>
              </CardHeader>
              <CardContent className="space-y-3">
                {isLoading ? (
                  <Skeleton className="h-24 w-full" />
                ) : selectedDayTasks.length === 0 ? (
                  <div className="space-y-3">
                    <p className="text-sm text-[var(--text-muted)]">
                      No tasks scheduled for this date.
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="w-full"
                      onClick={openCreateForSelectedDate}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Schedule Task Here
                    </Button>
                  </div>
                ) : (
                  selectedDayTasks.map((task) => (
                    <DraggableAgendaTask
                      key={task.id}
                      task={task}
                      canDrag={canRescheduleTask(task)}
                      isPending={pendingTaskIds.has(task.id)}
                      todayIso={todayIso}
                      teamName={task.teamId ? teamMap.get(task.teamId)?.name : ''}
                      onSelect={handleSelectTask}
                    />
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div>
                  <CardTitle>Undated Tasks</CardTitle>
                  <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    Open tasks without a due date
                  </p>
                </div>
                <Badge tone="neutral">{undatedTasks.length}</Badge>
              </CardHeader>
              <CardContent className="max-h-72 space-y-2.5 overflow-y-auto">
                {isLoading ? (
                  <Skeleton className="h-20 w-full" />
                ) : undatedTasks.length === 0 ? (
                  <p className="text-xs text-[var(--text-muted)]">
                    All open tasks have due dates.
                  </p>
                ) : (
                  undatedTasks.map((task) => (
                    <DraggableAgendaTask
                      key={task.id}
                      task={task}
                      canDrag={canRescheduleTask(task)}
                      isPending={pendingTaskIds.has(task.id)}
                      todayIso={todayIso}
                      teamName={task.teamId ? teamMap.get(task.teamId)?.name : ''}
                      onSelect={handleSelectTask}
                    />
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <DragOverlay>
          {activeDragTask ? (
            <div className="tf-card w-60 rounded-xl border-primary-500 p-3 shadow-xl">
              <p className="truncate text-xs font-semibold">{activeDragTask.title}</p>
              <p className="mt-1 text-[11px] text-[var(--text-muted)]">
                Drop on a date to reschedule
              </p>
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>

      {/* Personal Task Modals */}
      <PersonalTaskFormModal
        open={personalFormOpen}
        onClose={() => setPersonalFormOpen(false)}
        task={editingPersonal}
        defaultDueDate={selectedISO}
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
        defaultDueDate={selectedISO}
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
