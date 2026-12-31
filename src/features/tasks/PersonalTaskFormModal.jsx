import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, Modal, Select, Textarea } from '../../components/common'
import { useProjects } from '../../hooks/useProjects'
import { useTaskMutations } from '../../hooks/useTaskMutations'
import { personalTaskSchema } from '../../schemas/taskSchemas'

export function PersonalTaskFormModal({
  open,
  onClose,
  task = null,
  defaultStatus = 'todo',
  defaultDueDate = '',
}) {
  const { projects } = useProjects()
  const { createTask, updateTask, isMutating } = useTaskMutations()
  const [submitError, setSubmitError] = useState('')
  const isEditing = Boolean(task)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(personalTaskSchema),
    defaultValues: {
      title: '',
      description: '',
      status: defaultStatus,
      priority: 'medium',
      dueDate: '',
      projectId: '',
    },
  })

  useEffect(() => {
    if (!open) return
    Promise.resolve().then(() => setSubmitError(''))
    if (task) {
      reset({
        title: task.title || '',
        description: task.description || '',
        status: task.status || 'todo',
        priority: task.priority || 'medium',
        dueDate: task.dueDate || '',
        projectId: task.projectId || '',
      })
    } else {
      reset({
        title: '',
        description: '',
        status: defaultStatus,
        priority: 'medium',
        dueDate: defaultDueDate || '',
        projectId: '',
      })
    }
  }, [open, task, defaultStatus, defaultDueDate, reset])

  const onSubmit = async (values) => {
    if (isMutating) return
    setSubmitError('')

    try {
      if (isEditing) {
        await updateTask(task.id, values)
        toast.success('Personal task updated', { description: values.title })
      } else {
        await createTask(values)
        toast.success('Personal task created', { description: values.title })
      }
      onClose()
    } catch (error) {
      // Preserve entered form values on failure
      setSubmitError(error?.message || 'Unable to save task. Please try again.')
      toast.error(isEditing ? 'Failed to update task' : 'Failed to create task')
    }
  }

  return (
    <Modal
      open={open}
      onClose={isMutating ? undefined : onClose}
      title={isEditing ? 'Edit Personal Task' : 'New Personal Task'}
      description={
        isEditing
          ? 'Changes are saved directly to your private Supabase tasks.'
          : 'Create a private personal task stored in Supabase.'
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isMutating}>
            Cancel
          </Button>
          <Button type="submit" form="personal-task-form" loading={isMutating} disabled={isMutating}>
            {isEditing ? 'Save Changes' : 'Create Task'}
          </Button>
        </>
      }
    >
      <form id="personal-task-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {submitError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{submitError}</span>
          </div>
        )}

        <Input
          label="Task Title"
          placeholder="e.g., Review database security checklist"
          error={errors.title?.message}
          {...register('title')}
        />

        <Textarea
          label="Description (Optional)"
          placeholder="Add notes or steps..."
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
            label="Personal Project (Optional)"
            error={errors.projectId?.message}
            options={[
              { value: '', label: 'No project' },
              ...projects.map((p) => ({ value: p.id, label: p.name })),
            ]}
            {...register('projectId')}
          />
        </div>
      </form>
    </Modal>
  )
}
