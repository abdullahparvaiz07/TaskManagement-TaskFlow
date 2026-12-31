import { toast } from 'sonner'
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Checkbox, PageHeader } from '../../components/common'
import { ThemeSwitcher } from '../../components/common/ThemeSwitcher'
import { useTheme } from '../../hooks/useTheme'
import { useUserSettings } from '../../hooks/useUserSettings'

export default function SettingsPage() {
  const { settings, updateSetting } = useUserSettings()
  const { preference, theme } = useTheme()

  const handleToggle = (key, label) => {
    const nextValue = !settings[key]
    updateSetting(key, nextValue)
    toast.success(`${label} ${nextValue ? 'enabled' : 'disabled'}`)
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings"
        description="Customize appearance, notification preferences, and workspace behavior."
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Appearance</CardTitle>
              <CardDescription>
                Choose Light, Dark, or follow your operating system preference.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-sm font-medium">Theme Mode</p>
              <p className="text-xs text-[var(--text-muted)]">
                Preference: <strong>{preference}</strong> · Active: <strong>{theme}</strong>
              </p>
            </div>
            <ThemeSwitcher showLabels />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div>
              <CardTitle>Notification Preferences</CardTitle>
              <CardDescription>
                Saved locally per account for in-app reminders and browser alerts.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <Checkbox
              label="Daily email digest"
              description="Preference flag for daily task summaries (email delivery not enabled yet)."
              checked={settings.emailDigest}
              onChange={() => handleToggle('emailDigest', 'Daily email digest')}
            />
            <Checkbox
              label="In-app deadline reminders"
              description="Highlight tasks due today or overdue in the Notification Center."
              checked={settings.deadlineReminders}
              onChange={() => handleToggle('deadlineReminders', 'Deadline reminders')}
            />
            <Checkbox
              label="Desktop notifications"
              description="Show toast alerts when tasks or notifications update."
              checked={settings.desktopNotifications}
              onChange={() => handleToggle('desktopNotifications', 'Desktop notifications')}
            />
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
