import { forwardRef, useId } from 'react'

export const Select = forwardRef(function Select(
  { label, error, options = [], children, className = '', id, ...props },
  ref
) {
  const generatedId = useId()
  const selectId = id || generatedId

  return (
    <div className="w-full space-y-1.5">
      {label && (
        <label
          htmlFor={selectId}
          className="block text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]"
        >
          {label}
        </label>
      )}
      <select
        ref={ref}
        id={selectId}
        aria-invalid={Boolean(error)}
        className={`w-full rounded-lg border bg-[var(--bg-surface)] px-3 py-2 text-sm text-[var(--text-primary)] transition focus:outline-none focus:ring-2 focus:ring-primary-500/30 ${
          error
            ? 'border-red-500 focus:border-red-500'
            : 'border-[var(--border-subtle)] focus:border-primary-500'
        } ${className}`}
        {...props}
      >
        {options.length > 0
          ? options.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))
          : children}
      </select>
      {error && <p className="text-xs font-medium text-red-500">{error}</p>}
    </div>
  )
})
