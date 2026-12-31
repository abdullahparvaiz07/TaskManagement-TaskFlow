import { Layers } from 'lucide-react'

export function TaskFlowLogo({ showVersion = false, size = 'md' }) {
  const boxSize = size === 'sm' ? 'h-8 w-8 rounded-lg' : 'h-9 w-9 rounded-xl'
  const iconSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5'

  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`tf-gradient-bg flex shrink-0 items-center justify-center text-white shadow-sm ${boxSize}`}
      >
        <Layers className={iconSize} />
      </span>
      <span className="text-lg font-bold tracking-tight text-[var(--text-primary)]">
        TaskFlow
      </span>
      {showVersion && (
        <span className="hidden rounded-full bg-primary-500/10 px-2 py-0.5 text-[11px] font-semibold text-primary-600 dark:text-primary-300 sm:inline-block">
          Beta
        </span>
      )}
    </span>
  )
}
