export function ProgressBar({ value = 0, color, showLabel = false, className = '' }) {
  const clamped = Math.max(0, Math.min(100, value))

  return (
    <div className={`w-full ${className}`}>
      {showLabel && (
        <div className="mb-1.5 flex items-center justify-between text-xs">
          <span className="text-[var(--text-secondary)]">Progress</span>
          <span className="font-semibold text-[var(--text-primary)]">{clamped}%</span>
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={clamped}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-2.5 w-full overflow-hidden rounded-full border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)]"
      >
        <div
          style={{
            width: `${clamped}%`,
            backgroundColor: color || 'var(--brand-primary)',
          }}
          className="h-full rounded-full transition-[width] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)]"
        />
      </div>
    </div>
  )
}
