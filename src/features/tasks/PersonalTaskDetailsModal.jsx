import { Calendar, Folder, Pencil, Trash2 } from 'lucide-react'
import { toast } from 'sonner'
import { Badge, Button, Modal, PriorityBadge, StatusBadge } from '../../components/common'
import { useAuth } from '../../hooks/useAuth'
import { useTaskMutations } from '../../hooks/useTaskMutations'
import { formatShortDate, getTodayInTimezone, isOverdue } from '../../utils/dateUtils'

export function PersonalTaskDetailsModal({
  task,
  projectName,
  open,
  onClose,
  onEdit,
  onDelete,
}) {
  const { profile } = useAuth()
  const { updateTask, isMutating } = useTaskMutations()

  if (!task) return null

  const todayIso = getTodayInTimezone(profile?.timezone)
  const overdue = isOverdue(task.dueDate, task.status, todayIso)

  const handleStatusChange = async (nextStatus) => {
    if (nextStatus === task.status || isMutating) return
    try {
      await updateTask(task.id, { status: nextStatus })
      toast.success('Status updated')
      onClose()
    } catch (error) {
      toast.error(error?.message || 'Unable to update task status.')
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={task.title}
      description={
        task.completedAt
          ? `Completed ${new Date(task.completedAt).toLocaleString()}`
          : `Created ${new Date(task.createdAt).toLocaleDateString()}`
      }
      footer={
        <>
          <Button
            variant="outline"
            onClick={() => {
              onClose()
              onEdit(task)
            }}
          >
            <Pencil className="h-4 w-4" />
            Edit
          </Button>
          <Button
            variant="danger"
            onClick={() => {
              onClose()
              onDelete(task)
            }}
          >
            <Trash2 className="h-4 w-4" />
            Delete
          </Button>
        </>
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          <Badge tone="secondary">Personal</Badge>
          {overdue && <Badge tone="danger">Overdue</Badge>}
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Description
          </h4>
          <p className="mt-1.5 whitespace-pre-wrap text-sm leading-relaxed text-[var(--text-secondary)]">
            {task.description || 'No description provided.'}
          </p>
        </div>

        <div className="grid gap-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]/40 p-4 sm:grid-cols-2">
          <div className="flex items-center gap-2.5">
            <Calendar className="h-4 w-4 text-[var(--text-muted)]" />
            <div>
              <p className="text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                Due Date
              </p>
              <p className={`text-sm font-medium ${overdue ? 'text-red-500' : ''}`}>
                {formatShortDate(task.dueDate)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Folder className="h-4 w-4 text-[var(--text-muted)]" />
            <div>
              <p className="text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
                Project
              </p>
              <p className="text-sm font-medium">{projectName || 'No project'}</p>
            </div>
          </div>
        </div>

        <div>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Quick Status Transition
          </p>
          <div className="flex flex-wrap gap-2">
            {[
              { value: 'todo', label: 'To Do' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'completed', label: 'Completed' },
            ].map((opt) => (
              <Button
                key={opt.value}
                size="sm"
                variant={task.status === opt.value ? 'primary' : 'outline'}
                disabled={isMutating || task.status === opt.value}
                onClick={() => handleStatusChange(opt.value)}
              >
                {opt.label}
              </Button>
            ))}
          </div>
        </div>
      </div>
    </Modal>
  )
}
