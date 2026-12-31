import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Check, Copy, Info } from 'lucide-react'
import { toast } from 'sonner'
import { Button, Input, Modal, Select } from '../../components/common'
import { inviteMemberSchema } from '../../schemas/teamSchemas'
import { canInviteRole } from '../../utils/teamPermissions'

export function InviteMemberModal({
  open,
  onClose,
  team,
  actorRole,
  onCreateInvitation,
  isSaving = false,
}) {
  const [submitError, setSubmitError] = useState('')
  const [inviteLink, setInviteLink] = useState('')
  const [copied, setCopied] = useState(false)

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(inviteMemberSchema),
    defaultValues: {
      email: '',
      role: 'member',
      expiresInDays: 7,
    },
  })

  useEffect(() => {
    if (!open) return
    Promise.resolve().then(() => {
      setSubmitError('')
      setInviteLink('')
      setCopied(false)
    })
    reset({ email: '', role: 'member', expiresInDays: 7 })
  }, [open, reset])

  const roleOptions = [
    { value: 'member', label: 'Member' },
    ...(canInviteRole(actorRole, 'admin') ? [{ value: 'admin', label: 'Admin' }] : []),
  ]

  const onSubmit = async (values) => {
    if (isSaving || !team) return
    setSubmitError('')
    try {
      const res = await onCreateInvitation(values)
      const origin = typeof window !== 'undefined' ? window.location.origin : ''
      const url = `${origin}/invite?token=${encodeURIComponent(res.token)}`
      setInviteLink(url)
      toast.success('Invitation link generated', {
        description: 'Share this single-use link directly with the invited recipient.',
      })
    } catch (error) {
      setSubmitError(error?.message || 'Unable to generate invitation.')
      toast.error('Invitation failed')
    }
  }

  const handleCopy = async () => {
    if (!inviteLink) return
    try {
      await navigator.clipboard.writeText(inviteLink)
      setCopied(true)
      toast.success('Invitation link copied to clipboard')
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      toast.error('Unable to copy automatically. Please copy the link manually.')
    }
  }

  return (
    <Modal
      open={open}
      onClose={isSaving ? undefined : onClose}
      title={`Invite to ${team?.name || 'Team'}`}
      description="Generates a cryptographically secure, single-use invitation link."
      footer={
        inviteLink ? (
          <Button onClick={onClose}>Done</Button>
        ) : (
          <>
            <Button variant="outline" onClick={onClose} disabled={isSaving}>
              Cancel
            </Button>
            <Button type="submit" form="invite-member-form" loading={isSaving} disabled={isSaving}>
              Generate Invitation Link
            </Button>
          </>
        )
      }
    >
      {inviteLink ? (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-primary-500/25 bg-primary-500/10 px-3.5 py-2.5 text-xs text-primary-700 dark:text-primary-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Copy this link now:</strong> TaskFlow stores only a cryptographic hash in the
              database, so this link cannot be retrieved again after closing this dialog. Automated
              email delivery is not configured in this phase.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={inviteLink}
              aria-label="Generated invitation link"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] px-3 py-2 text-xs text-[var(--text-primary)]"
            />
            <Button variant="outline" size="sm" onClick={handleCopy}>
              {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
              {copied ? 'Copied' : 'Copy'}
            </Button>
          </div>
        </div>
      ) : (
        <form id="invite-member-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
            label="Recipient Email Address"
            type="email"
            placeholder="teammate@example.com"
            error={errors.email?.message}
            {...register('email')}
          />

          <div className="grid gap-4 sm:grid-cols-2">
            <Select
              label="Role"
              error={errors.role?.message}
              options={roleOptions}
              {...register('role')}
            />

            <Select
              label="Expires In"
              error={errors.expiresInDays?.message}
              options={[
                { value: 1, label: '1 day' },
                { value: 7, label: '7 days' },
                { value: 14, label: '14 days' },
                { value: 30, label: '30 days' },
              ]}
              {...register('expiresInDays')}
            />
          </div>
        </form>
      )}
    </Modal>
  )
}
