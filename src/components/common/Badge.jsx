const TONES = {
  neutral:
    'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
  primary:
    'bg-primary-500/10 text-primary-700 dark:text-primary-300 border-primary-500/20',
  secondary:
    'bg-secondary-500/10 text-secondary-700 dark:text-secondary-300 border-secondary-500/20',
  success:
    'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border-emerald-500/20',
  warning:
    'bg-amber-500/10 text-amber-700 dark:text-amber-300 border-amber-500/20',
  danger:
    'bg-red-500/10 text-red-700 dark:text-red-300 border-red-500/20',
}

export function Badge({ children, tone, variant, className = '' }) {
  const resolved = tone || variant || 'neutral'
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[resolved] || TONES.neutral} ${className}`}
    >
      {children}
    </span>
  )
}

export function PriorityBadge({ priority }) {
  const map = {
    low: { label: 'Low', tone: 'neutral' },
    medium: { label: 'Medium', tone: 'primary' },
    high: { label: 'High', tone: 'warning' },
    urgent: { label: 'Urgent', tone: 'danger' },
  }
  const config = map[priority] || map.medium
  return <Badge tone={config.tone}>{config.label}</Badge>
}

export function StatusBadge({ status }) {
  const map = {
    todo: { label: 'To Do', tone: 'neutral' },
    in_progress: { label: 'In Progress', tone: 'warning' },
    completed: { label: 'Completed', tone: 'success' },
    planning: { label: 'Planning', tone: 'secondary' },
  }
  const config = map[status] || map.todo
  return <Badge tone={config.tone}>{config.label}</Badge>
}
