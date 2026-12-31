import { useEffect, useMemo, useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Avatar, Button, Checkbox, Input, Modal, Select, Textarea } from '../../components/common'
import { useAuth } from '../../hooks/useAuth'
import { useTeamMembers } from '../../hooks/useTeamMembers'
import { useTeamProjects } from '../../hooks/useTeamProjects'
import { teamTaskSchema } from '../../schemas/teamSchemas'
import { syncTaskAssignees } from '../../services/assignmentService'
import { createTeamTask, toFriendlyTaskError, updateTeamTask } from '../../services/taskService'
import { notifyTeamDataChanged } from '../../utils/dataEvents'
import { canAssignTeamTasks } from '../../utils/teamPermissions'

export function TeamTaskFormModal({
  open,
  onClose,
  task = null,
  teams = [],
  defaultTeamId = '',
  defaultStatus = 'todo',
  defaultDueDate = '',
}) {
  const { user } = useAuth()
  const isEditing = Boolean(task)
  const [submitError, setSubmitError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [selectedAssignees, setSelectedAssignees] = useState([])

  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(teamTaskSchema),
    defaultValues: {
      teamId: defaultTeamId || teams[0]?.id || '',
      title: '',
      description: '',
      status: defaultStatus,
      priority: 'medium',
      dueDate: '',
      projectId: '',
    },
  })

  const watchedTeamId = useWatch({ control, name: 'teamId' })
  const selectedTeam = useMemo(
    () => teams.find((t) => t.id === watchedTeamId) || null,
    [teams, watchedTeamId]
  )
  const allowAssign = canAssignTeamTasks(selectedTeam?.role)

  const { members } = useTeamMembers(open && watchedTeamId ? watchedTeamId : null)
  const { projects: allTeamProjects } = useTeamProjects(watchedTeamId || 'all')

  const scopedProjects = useMemo(
    () => allTeamProjects.filter((p) => p.teamId === watchedTeamId),
    [allTeamProjects, watchedTeamId]
  )

  useEffect(() => {
    if (!open) return
    Promise.resolve().then(() => setSubmitError(''))
    if (task) {
      reset({
        teamId: task.teamId || '',
        title: task.title || '',
        description: task.description || '',
        status: task.status || 'todo',
        priority: task.priority || 'medium',
        dueDate: task.dueDate || '',
        projectId: task.projectId || '',
      })
      Promise.resolve().then(() => setSelectedAssignees(task.assigneeIds || []))
    } else {
      reset({
        teamId: defaultTeamId || teams[0]?.id || '',
        title: '',
        description: '',
        status: defaultStatus,
        priority: 'medium',
        dueDate: defaultDueDate || '',
        projectId: '',
      })
      Promise.resolve().then(() => setSelectedAssignees([]))
    }
  }, [open, task, defaultTeamId, defaultStatus, defaultDueDate, teams, reset])

  const toggleAssignee = (uid) => {
    setSelectedAssignees((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    )
  }

  const onSubmit = async (values) => {
    if (isSaving || !user?.id) return
    setSubmitError('')
    setIsSaving(true)

    try {
      let savedTask
      if (isEditing) {
        savedTask = await updateTeamTask(task.id, values)
      } else {
        savedTask = await createTeamTask(user.id, values)
      }

      if (allowAssign && savedTask?.id) {
        const syncRes = await syncTaskAssignees({
          taskId: savedTask.id,
          currentAssigneeIds: isEditing ? task.assigneeIds || [] : [],
          nextAssigneeIds: selectedAssignees,
          assignedByUserId: user.id,
        })

        if (syncRes.failedUserIds.length > 0) {
          toast.warning(
            `Task saved, but ${syncRes.failedUserIds.length} assignee change(s) could not be applied.`
          )
        }
      }

      notifyTeamDataChanged()
      toast.success(isEditing ? 'Team task updated' : 'Team task created', {
        description: values.title,
      })
      onClose()
    } catch (error) {
      setSubmitError(toFriendlyTaskError(error, 'Unable to save team task.'))
      toast.error(isEditing ? 'Failed to update team task' : 'Failed to create team task')
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      onClose={isSaving ? undefined : onClose}
      title={isEditing ? 'Edit Team Task' : 'New Team Task'}
      description="Collaborative task scoped to a team workspace in Supabase."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" form="team-task-form" loading={isSaving} disabled={isSaving}>
            {isEditing ? 'Save Changes' : 'Create Team Task'}
          </Button>
        </>
      }
    >
      <form id="team-task-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <Select
          label="Team"
          disabled={isEditing}
          error={errors.teamId?.message}
          options={teams.map((t) => ({ value: t.id, label: `${t.name} (${t.role})` }))}
          {...register('teamId')}
        />

        <Input
          label="Task Title"
          placeholder="e.g., Review team sprint deliverables"
          error={errors.title?.message}
          {...register('title')}
        />

        <Textarea
          label="Description (Optional)"
          placeholder="Context, acceptance criteria, or notes..."
          rows={3}
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Status"
            error={errors.status?.message}
            options={[
              { value: 'todo', label: 'To Do' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'completed', label: 'Completed' },
            ]}
            {...register('status')}
          />

          <Select
            label="Priority"
            error={errors.priority?.message}
            options={[
              { value: 'low', label: 'Low' },
              { value: 'medium', label: 'Medium' },
              { value: 'high', label: 'High' },
              { value: 'urgent', label: 'Urgent' },
            ]}
            {...register('priority')}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Due Date (Optional)"
            type="date"
            error={errors.dueDate?.message}
            {...register('dueDate')}
          />

          <Select
            label="Team Project (Optional)"
            error={errors.projectId?.message}
            options={[
              { value: '', label: 'No project' },
              ...scopedProjects.map((p) => ({ value: p.id, label: p.name })),
            ]}
            {...register('projectId')}
          />
        </div>

        {allowAssign ? (
          <div className="space-y-2">
            <label className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
              Assignees ({selectedAssignees.length} selected)
            </label>
            <div className="max-h-40 space-y-2 overflow-y-auto rounded-xl border border-[var(--border-subtle)] p-3">
              {members.length === 0 ? (
                <p className="text-xs text-[var(--text-muted)]">No members loaded.</p>
              ) : (
                members.map((m) => (
                  <div key={m.userId} className="flex items-center justify-between gap-2">
                    <Checkbox
                      checked={selectedAssignees.includes(m.userId)}
                      onChange={() => toggleAssignee(m.userId)}
                      label={
                        <span className="inline-flex items-center gap-2">
                          <Avatar
                            name={m.fullName}
                            initials={m.initials}
                            color={m.avatarColor}
                            size="xs"
                          />
                          <span className="text-xs font-medium">{m.fullName}</span>
                        </span>
                      }
                    />
                    <span className="text-[11px] text-[var(--text-muted)]">{m.role}</span>
                  </div>
                ))
              )}
            </div>
          </div>
        ) : (
          <p className="text-xs text-[var(--text-muted)]">
            Only team owners and admins can assign team members to tasks.
          </p>
        )}
      </form>
    </Modal>
  )
}
