import { useState } from 'react'
import { Calendar, Folder, Pencil, Trash2, Users } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, Badge, Button, Modal, PriorityBadge, StatusBadge } from '../../components/common'
import { useAuth } from '../../hooks/useAuth'
import { useTeamMembers } from '../../hooks/useTeamMembers'
import { useTeamPermissions } from '../../hooks/useTeamPermissions'
import { toFriendlyTaskError, updateTeamTask } from '../../services/taskService'
import { notifyTeamDataChanged } from '../../utils/dataEvents'
import { formatShortDate, getTodayInTimezone, isOverdue } from '../../utils/dateUtils'
import { TaskCommentsSection } from './TaskCommentsSection'

export function TeamTaskDetailsModal({
  task,
  teamName,
  teamRole,
  projectName,
  open,
  onClose,
  onEdit,
  onDelete,
}) {
  const { profile } = useAuth()
  const perms = useTeamPermissions(teamRole)
  const { members } = useTeamMembers(open && task?.teamId ? task.teamId : null)
  const [updatingStatus, setUpdatingStatus] = useState(false)

  if (!task) return null

  const todayIso = getTodayInTimezone(profile?.timezone)
  const overdue = isOverdue(task.dueDate, task.status, todayIso)
  const canEditFull = perms.canEditFullTeamTask(task.ownerId)
  const canChangeStatus = perms.canUpdateTeamTaskStatus(task)
  const canDelete = perms.canDeleteTeamTask(task.ownerId)

  const memberMap = new Map(members.map((m) => [m.userId, m]))
  const assignees = (task.assigneeIds || []).map((id) => memberMap.get(id)).filter(Boolean)

  const handleStatusChange = async (nextStatus) => {
    if (nextStatus === task.status || updatingStatus) return
    setUpdatingStatus(true)
    try {
      await updateTeamTask(task.id, { status: nextStatus })
      notifyTeamDataChanged()
      toast.success('Team task status updated')
      onClose()
    } catch (error) {
      toast.error(toFriendlyTaskError(error, 'Unable to update task status.'))
    } finally {
      setUpdatingStatus(false)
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
      size="lg"
      footer={
        canEditFull || canDelete ? (
          <>
            {canEditFull && (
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
            )}
            {canDelete && (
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
            )}
          </>
        ) : null
      }
    >
      <div className="space-y-5">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={task.status} />
          <PriorityBadge priority={task.priority} />
          <Badge tone="primary">{teamName || 'Team'}</Badge>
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

          <div className="sm:col-span-2">
            <p className="mb-1.5 flex items-center gap-1.5 text-[11px] uppercase tracking-wide text-[var(--text-muted)]">
              <Users className="h-3.5 w-3.5" />
              Assignees ({task.assigneeIds?.length || 0})
            </p>
            {assignees.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">Unassigned</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {assignees.map((m) => (
                  <span
                    key={m.userId}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-xs font-medium"
                  >
                    <Avatar
                      name={m.fullName}
                      initials={m.initials}
                      color={m.avatarColor}
                      size="xs"
                    />
                    {m.fullName}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>

        {canChangeStatus && (
          <div>
            <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
              Status Transition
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
                  disabled={updatingStatus || task.status === opt.value}
                  onClick={() => handleStatusChange(opt.value)}
                >
                  {opt.label}
                </Button>
              ))}
            </div>
          </div>
        )}

        <TaskCommentsSection taskId={task.id} teamId={task.teamId} teamRole={teamRole} />
      </div>
    </Modal>
  )
}
