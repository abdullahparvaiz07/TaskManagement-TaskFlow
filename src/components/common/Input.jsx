import { forwardRef, useId } from 'react'

export const Input = forwardRef(function Input(
  { label, error, hint, leftIcon, rightElement, className = '', id, ...props },
  ref
) {
  const generatedId = useId()
  const inputId = id || generatedId

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={inputId}
          className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
        >
          {label}
        </label>
      )}
      <div className="relative flex items-center">
        {leftIcon && (
          <span className="pointer-events-none absolute left-3 text-[var(--text-muted)]">
            {leftIcon}
          </span>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={Boolean(error)}
          className={`w-full rounded-lg border bg-[var(--bg-surface)] py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] transition focus:outline-none focus:ring-2 focus:ring-primary-500/30 ${
            leftIcon ? 'pl-9' : 'px-3'
          } ${rightElement ? 'pr-10' : 'pr-3'} ${
            error
              ? 'border-red-500 focus:border-red-500 focus:ring-red-500/25'
              : 'border-[var(--border-subtle)] focus:border-primary-500'
          } ${className}`}
          {...props}
        />
        {rightElement && <div className="absolute right-2.5 flex items-center">{rightElement}</div>}
      </div>
      {error && <p className="text-xs font-medium text-red-500">{error}</p>}
      {!error && hint && <p className="text-xs text-[var(--text-muted)]">{hint}</p>}
    </div>
  )
})
