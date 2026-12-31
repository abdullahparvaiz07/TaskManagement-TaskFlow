import { isValidElement } from 'react'

export function EmptyState({ icon: Icon, title, description, action }) {
  return (
    <div className="tf-card flex flex-col items-center justify-center rounded-2xl px-6 py-12 text-center">
      {Icon && (
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-500/10 text-primary-600 dark:text-primary-400">
          {isValidElement(Icon) ? Icon : <Icon className="h-6 w-6" />}
        </div>
      )}
      <h3 className="text-base font-semibold">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-sm text-[var(--text-secondary)]">{description}</p>
      )}
      {action && <div className="mt-5">{action}</div>}
    </div>
  )
}
