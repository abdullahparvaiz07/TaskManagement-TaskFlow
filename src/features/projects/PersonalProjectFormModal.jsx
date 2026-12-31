import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, Modal, Select, Textarea } from '../../components/common'
import { personalProjectSchema } from '../../schemas/projectSchemas'

export function PersonalProjectFormModal({
  open,
  onClose,
  project = null,
  onSave,
  isSaving = false,
}) {
  const [submitError, setSubmitError] = useState('')
  const isEditing = Boolean(project)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(personalProjectSchema),
    defaultValues: {
      name: '',
      description: '',
      status: 'planning',
      color: '#6366F1',
      deadline: '',
    },
  })

  useEffect(() => {
    if (!open) return
    Promise.resolve().then(() => setSubmitError(''))
    if (project) {
      reset({
        name: project.name || '',
        description: project.description || '',
        status: project.status || 'planning',
        color: project.color || '#6366F1',
        deadline: project.deadline || '',
      })
    } else {
      reset({
        name: '',
        description: '',
        status: 'planning',
        color: '#6366F1',
        deadline: '',
      })
    }
  }, [open, project, reset])

  const onSubmit = async (values) => {
    if (isSaving) return
    setSubmitError('')
    try {
      await onSave(values, project?.id)
      toast.success(isEditing ? 'Personal project updated' : 'Personal project created', {
        description: values.name,
      })
      onClose()
    } catch (error) {
      setSubmitError(error?.message || 'Unable to save project.')
      toast.error(isEditing ? 'Failed to update project' : 'Failed to create project')
    }
  }

  return (
    <Modal
      open={open}
      onClose={isSaving ? undefined : onClose}
      title={isEditing ? 'Edit Personal Project' : 'New Personal Project'}
      description="Private project owned exclusively by your account."
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" form="personal-project-form" loading={isSaving} disabled={isSaving}>
            {isEditing ? 'Save Changes' : 'Create Project'}
          </Button>
        </>
      }
    >
      <form id="personal-project-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
          label="Project Name"
          placeholder="e.g., Semester Thesis Prep"
          error={errors.name?.message}
          {...register('name')}
        />

        <Textarea
          label="Description (Optional)"
          placeholder="Scope, goals, or milestones..."
          rows={3}
          error={errors.description?.message}
          {...register('description')}
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Deadline (Optional)"
            type="date"
            error={errors.deadline?.message}
            {...register('deadline')}
          />

          <Select
            label="Status"
            error={errors.status?.message}
            options={[
              { value: 'planning', label: 'Planning' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'completed', label: 'Completed' },
            ]}
            {...register('status')}
          />

          <Select
            label="Accent Color"
            error={errors.color?.message}
            options={[
              { value: '#6366F1', label: 'Indigo' },
              { value: '#8B5CF6', label: 'Violet' },
              { value: '#10B981', label: 'Emerald' },
              { value: '#0EA5E9', label: 'Sky' },
              { value: '#F59E0B', label: 'Amber' },
            ]}
            {...register('color')}
          />
        </div>
      </form>
    </Modal>
  )
}
