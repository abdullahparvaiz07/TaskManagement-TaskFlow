import { Loader2 } from 'lucide-react'

const VARIANTS = {
  primary:
    'tf-gradient-bg border-[1.6px] border-[#202124] text-[#202124] font-semibold shadow-[0_3px_0_0_#202124] hover:-translate-y-0.5 hover:shadow-[0_4px_0_0_#202124] active:translate-y-0.5 active:shadow-none focus-visible:ring-primary-500 dark:shadow-[0_3px_0_0_#0b100c]',
  secondary:
    'bg-[var(--bg-surface-muted)] text-[var(--text-primary)] border border-[var(--border-subtle)] hover:-translate-y-0.5 hover:border-[#202124] hover:shadow-[0_2px_0_0_#202124] active:translate-y-0 active:shadow-none focus-visible:ring-primary-500 dark:hover:border-[#fff9ed]',
  outline:
    'border-[1.5px] border-[#202124] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:-translate-y-0.5 hover:shadow-[0_3px_0_0_#202124] active:translate-y-0.5 active:shadow-none focus-visible:ring-primary-500 dark:border-[#51594f] dark:hover:border-[#fff9ed] dark:hover:shadow-[0_3px_0_0_#0b100c]',
  ghost:
    'text-[var(--text-secondary)] hover:bg-[var(--bg-surface-muted)] hover:text-[var(--text-primary)] active:scale-[0.97] focus-visible:ring-primary-500',
  danger:
    'border-[1.6px] border-[#202124] bg-red-600 text-white shadow-[0_3px_0_0_#202124] hover:-translate-y-0.5 hover:bg-red-700 hover:shadow-[0_4px_0_0_#202124] active:translate-y-0.5 active:shadow-none focus-visible:ring-red-500',
}

const SIZES = {
  sm: 'h-8 px-3 text-xs rounded-lg gap-1.5',
  md: 'h-9 px-4 text-sm rounded-lg gap-2',
  lg: 'h-11 px-5 text-sm rounded-xl gap-2',
  icon: 'h-9 w-9 rounded-lg justify-center',
}

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  loading = false,
  disabled = false,
  className = '',
  ...props
}) {
  return (
    <button
      type={type}
      disabled={disabled || loading}
      className={`inline-flex items-center justify-center font-medium transition-all duration-150 ease-out focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--bg-page)] disabled:pointer-events-none disabled:opacity-50 ${VARIANTS[variant] || VARIANTS.primary} ${SIZES[size] || SIZES.md} ${className}`}
      {...props}
    >
      {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
}
