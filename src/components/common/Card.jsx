export function Card({ children, className = '', interactive = false, ...props }) {
  return (
    <div
      className={`tf-card rounded-xl transition-all duration-200 ease-out ${
        interactive ? 'tf-card-interactive' : ''
      } ${className}`}
      {...props}
    >
      {children}
    </div>
  )
}

export function CardHeader({ children, className = '' }) {
  return (
    <div className={`flex items-start justify-between gap-4 border-b border-[var(--border-subtle)] px-5 py-4 ${className}`}>
      {children}
    </div>
  )
}

export function CardTitle({ children, className = '' }) {
  return <h3 className={`text-base font-semibold tracking-tight ${className}`}>{children}</h3>
}

export function CardDescription({ children, className = '' }) {
  return <p className={`mt-0.5 text-xs text-[var(--text-secondary)] ${className}`}>{children}</p>
}

export function CardContent({ children, className = '' }) {
  return <div className={`p-5 ${className}`}>{children}</div>
}
