import { useEffect, useState } from 'react'
import { Pencil, Trash2 } from 'lucide-react'
import { Badge, Button, Modal, Skeleton, StatusBadge } from '../../components/common'
import { useAuth } from '../../hooks/useAuth'
import { getTeamTasks } from '../../services/taskService'
import { formatShortDate } from '../../utils/dateUtils'

export function TeamProjectDetailsModal({
  project,
  teamName,
  canManage = false,
  open,
  onClose,
  onEdit,
  onDelete,
}) {
  const { user } = useAuth()
  const [linkedTasks, setLinkedTasks] = useState([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open || !project?.id || !user?.id) return undefined
    let active = true
    Promise.resolve()
      .then(() => {
        if (active) setLoading(true)
        return getTeamTasks({
          userId: user.id,
          teamId: project.teamId,
          projectId: project.id,
          page: 1,
          pageSize: 50,
          sortBy: 'due_date',
        })
      })
      .then((res) => {
        if (active) setLinkedTasks(res.tasks || [])
      })
      .catch(() => {
        if (active) setLinkedTasks([])
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [open, project?.id, project?.teamId, user?.id])

  if (!project) return null

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={project.name}
      description={project.description || 'Team project'}
      footer={
        canManage ? (
          <>
            <Button
              variant="outline"
              onClick={() => {
                onClose()
                onEdit(project)
              }}
            >
              <Pencil className="h-4 w-4" />
              Edit
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                onClose()
                onDelete(project)
              }}
            >
              <Trash2 className="h-4 w-4" />
              Delete
            </Button>
          </>
        ) : null
      }
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <StatusBadge status={project.status} />
          <Badge tone="primary">{teamName || 'Team Project'}</Badge>
          {project.deadline && (
            <Badge tone="neutral">Due {formatShortDate(project.deadline)}</Badge>
          )}
        </div>

        <div>
          <h4 className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">
            Linked Team Tasks ({linkedTasks.length})
          </h4>
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-9 w-full" />
              <Skeleton className="h-9 w-full" />
            </div>
          ) : linkedTasks.length === 0 ? (
            <p className="rounded-xl border border-[var(--border-subtle)] p-4 text-sm text-[var(--text-muted)]">
              No team tasks assigned to this project yet.
            </p>
          ) : (
            <div className="max-h-60 divide-y divide-[var(--border-subtle)] overflow-y-auto rounded-xl border border-[var(--border-subtle)]">
              {linkedTasks.map((task) => (
                <div key={task.id} className="flex items-center justify-between gap-2 px-4 py-2.5">
                  <span className="truncate text-sm font-medium">{task.title}</span>
                  <StatusBadge status={task.status} />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </Modal>
  )
}
