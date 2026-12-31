import { forwardRef, useId } from 'react'

export const Checkbox = forwardRef(function Checkbox(
  { label, description, className = '', id, ...props },
  ref
) {
  const generatedId = useId()
  const checkboxId = id || generatedId

  return (
    <label
      htmlFor={checkboxId}
      className="group inline-flex cursor-pointer items-start gap-2.5 select-none"
    >
      <input
        ref={ref}
        id={checkboxId}
        type="checkbox"
        className={`tf-checkbox-pop mt-0.5 h-4 w-4 rounded border-[var(--border-subtle)] accent-[#FF9078] transition-transform duration-150 group-hover:scale-105 focus:ring-2 focus:ring-primary-500/40 ${className}`}
        {...props}
      />
      {(label || description) && (
        <span className="text-sm leading-tight">
          {label && (
            <span className="font-medium text-[var(--text-primary)] transition-colors group-hover:text-primary-600 dark:group-hover:text-primary-400">
              {label}
            </span>
          )}
          {description && (
            <span className="mt-0.5 block text-xs text-[var(--text-muted)]">{description}</span>
          )}
        </span>
      )}
    </label>
  )
})
