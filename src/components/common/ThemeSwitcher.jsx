import { Monitor, Moon, Sun } from 'lucide-react'
import { useTheme } from '../../hooks/useTheme'

const THEME_OPTIONS = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
]

export function ThemeSwitcher({ showLabels = false }) {
  const { preference, setTheme } = useTheme()

  return (
    <div
      role="group"
      aria-label="Theme preference"
      className="inline-flex items-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-0.5"
    >
      {THEME_OPTIONS.map((option) => {
        const Icon = option.icon
        const isActive = preference === option.value
        return (
          <button
            key={option.value}
            type="button"
            onClick={() => setTheme(option.value)}
            title={`${option.label} theme`}
            aria-label={`${option.label} theme`}
            aria-pressed={isActive}
            className={`inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-xs font-medium transition ${
              isActive
                ? 'bg-[var(--bg-surface)] text-primary-600 shadow-sm dark:text-primary-300'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            {showLabels && <span className="hidden lg:inline">{option.label}</span>}
          </button>
        )
      })}
    </div>
  )
}
