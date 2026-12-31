import { useId } from 'react'
import { motion } from 'motion/react'
import { SPRING_TACTILE } from '../../utils/motionConfig'

export function Tabs({ tabs = [], activeTab, value, onChange, className = '' }) {
  const current = activeTab ?? value
  const tabGroupId = useId()

  return (
    <div
      role="tablist"
      className={`inline-flex max-w-full items-center overflow-x-auto rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface-muted)] p-1 ${className}`}
    >
      {tabs.map((tab) => {
        const isActive = tab.value === current
        const Icon = tab.icon
        return (
          <button
            key={tab.value}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.value)}
            className={`relative inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors duration-150 sm:px-3 sm:text-sm ${
              isActive
                ? 'text-[#202124]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {isActive && (
              <motion.span
                layoutId={`tf-tab-pill-${tabGroupId}`}
                transition={SPRING_TACTILE}
                className="absolute inset-0 rounded-lg border border-[#202124] bg-[#FFDC59] shadow-[0_2px_0_0_#202124]"
              />
            )}
            <span className="relative z-10 inline-flex items-center gap-1.5">
              {Icon && <Icon className="h-4 w-4" />}
              <span>{tab.label}</span>
              {typeof tab.count === 'number' && (
                <span
                  className={`ml-0.5 rounded-full px-1.5 py-0.5 text-[11px] font-bold ${
                    isActive
                      ? 'bg-[#FFF9ED] text-[#202124]'
                      : 'bg-[var(--bg-surface)] text-[var(--text-secondary)]'
                  }`}
                >
                  {tab.count}
                </span>
              )}
            </span>
          </button>
        )
      })}
    </div>
  )
}
