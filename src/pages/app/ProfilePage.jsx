import { useState } from 'react'
import { AlertCircle } from 'lucide-react'
import { toast } from 'sonner'
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  PageHeader,
  Skeleton,
} from '../../components/common'
import { useAuth } from '../../hooks/useAuth'
import { useDashboard } from '../../hooks/useDashboard'
import { computeInitials } from '../../services/profileService'

function ProfileForm({ profile, user, isProfileLoading, updateProfile, refreshProfile }) {
  const [fullName, setFullName] = useState(
    () => profile?.full_name || user?.user_metadata?.full_name || ''
  )
  const [roleTitle, setRoleTitle] = useState(() => profile?.role_title || 'Member')
  const [timezone, setTimezone] = useState(() => profile?.timezone || 'UTC')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  const displayEmail = profile?.email || user?.email || ''

  const handleSave = async (e) => {
    e.preventDefault()
    setSaveError('')
    if (fullName.trim().length < 2) {
      setSaveError('Full name must be at least 2 characters.')
      return
    }
    setSaving(true)
    try {
      await updateProfile({
        full_name: fullName.trim(),
        role_title: roleTitle.trim() || 'Member',
        timezone: timezone.trim() || 'UTC',
      })
      toast.success('Profile updated in Supabase')
    } catch (error) {
      setSaveError(error?.message || 'Unable to update profile.')
      toast.error('Profile update failed')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Card className="lg:col-span-2">
      <CardHeader>
        <div className="flex w-full items-center justify-between gap-2">
          <CardTitle>Personal Information</CardTitle>
          <Button variant="ghost" size="sm" onClick={refreshProfile} disabled={isProfileLoading}>
            Refresh
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSave} className="space-y-4">
          {saveError && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{saveError}</span>
            </div>
          )}

          <Input
            label="Full Name"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            disabled={isProfileLoading && !profile}
          />
          <Input
            label="Email Address"
            value={displayEmail}
            disabled
            hint="Email is managed by Supabase Auth and cannot be modified here."
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label="Display Title"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              hint="Display label only (does not grant team permissions)."
              disabled={isProfileLoading && !profile}
            />
            <Input
              label="Timezone"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              disabled={isProfileLoading && !profile}
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit" loading={saving} disabled={saving || (isProfileLoading && !profile)}>
              Save Changes
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  )
}

export default function ProfilePage() {
  const { user, profile, isProfileLoading, updateProfile, refreshProfile } = useAuth()
  const { stats } = useDashboard()

  const displayEmail = profile?.email || user?.email || ''
  const displayName = profile?.full_name || displayEmail.split('@')[0] || 'User'

  return (
    <div className="space-y-6">
      <PageHeader
        title="Profile"
        description="Manage your Supabase-backed account profile and view your live task summary."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 text-center">
          {isProfileLoading && !profile ? (
            <div className="flex flex-col items-center space-y-3 py-4">
              <Skeleton className="h-16 w-16 rounded-full" />
              <Skeleton className="h-5 w-36" />
              <Skeleton className="h-4 w-24" />
            </div>
          ) : (
            <div className="flex flex-col items-center">
              <Avatar
                name={displayName}
                initials={computeInitials(displayName, displayEmail)}
                color={profile?.avatar_color || '#6366F1'}
                size="xl"
              />
              <h2 className="mt-4 text-lg font-bold">{displayName}</h2>
              <p className="text-sm text-[var(--text-secondary)]">
                {profile?.role_title || 'Member'}
              </p>
              <Badge tone="success" className="mt-2">
                Authenticated User
              </Badge>
            </div>
          )}

          <div className="mt-6 grid grid-cols-3 gap-2 border-t border-[var(--border-subtle)] pt-4 text-center">
            <div>
              <p className="text-lg font-bold">{stats.total}</p>
              <p className="text-[11px] text-[var(--text-muted)]">Tasks</p>
            </div>
            <div>
              <p className="text-lg font-bold text-emerald-500">{stats.completed}</p>
              <p className="text-[11px] text-[var(--text-muted)]">Done</p>
            </div>
            <div>
              <p className="text-lg font-bold text-primary-500">{stats.completionRate}%</p>
              <p className="text-[11px] text-[var(--text-muted)]">Rate</p>
            </div>
          </div>
        </Card>

        <ProfileForm
          key={`${profile?.id || user?.id || 'loading'}-${profile?.updated_at || ''}`}
          profile={profile}
          user={user}
          isProfileLoading={isProfileLoading}
          updateProfile={updateProfile}
          refreshProfile={refreshProfile}
        />
      </div>
    </div>
  )
}
