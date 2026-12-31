import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, Modal, Textarea } from '../../components/common'
import { teamSchema } from '../../schemas/teamSchemas'

export function TeamFormModal({ open, onClose, team = null, onSave, isSaving = false }) {
  const [submitError, setSubmitError] = useState('')
  const isEditing = Boolean(team)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(teamSchema),
    defaultValues: { name: '', description: '' },
  })

  useEffect(() => {
    if (!open) return
    Promise.resolve().then(() => setSubmitError(''))
    reset({
      name: team?.name || '',
      description: team?.description || '',
    })
  }, [open, team, reset])

  const onSubmit = async (values) => {
    if (isSaving) return
    setSubmitError('')
    try {
      await onSave(values, team?.id)
      toast.success(isEditing ? 'Team updated' : 'Team created', {
        description: values.name,
      })
      onClose()
    } catch (error) {
      setSubmitError(error?.message || 'Unable to save team.')
      toast.error(isEditing ? 'Failed to update team' : 'Failed to create team')
    }
  }

  return (
    <Modal
      open={open}
      onClose={isSaving ? undefined : onClose}
      title={isEditing ? 'Edit Team' : 'Create Team'}
      description={
        isEditing
          ? 'Update team name and description.'
          : 'Creates a collaborative team workspace with you as the owner.'
      }
      footer={
        <>
          <Button variant="outline" onClick={onClose} disabled={isSaving}>
            Cancel
          </Button>
          <Button type="submit" form="team-form" loading={isSaving} disabled={isSaving}>
            {isEditing ? 'Save Changes' : 'Create Team'}
          </Button>
        </>
      }
    >
      <form id="team-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
          label="Team Name"
          placeholder="e.g., Product Engineering"
          error={errors.name?.message}
          {...register('name')}
        />

        <Textarea
          label="Description (Optional)"
          placeholder="Describe what this team collaborates on..."
          rows={3}
          error={errors.description?.message}
          {...register('description')}
        />
      </form>
    </Modal>
  )
}
