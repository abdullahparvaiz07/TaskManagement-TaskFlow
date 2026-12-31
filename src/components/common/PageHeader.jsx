import { motion } from 'motion/react'
import { EASE_OUT_SNAPPY } from '../../utils/motionConfig'
import { SplitTextReveal } from './MotionPrimitives'

export function PageHeader({ title, description, actions, badge }) {
  return (
    <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
            {typeof title === 'string' ? (
              <SplitTextReveal text={title} trigger="mount" stagger={0.08} />
            ) : (
              title
            )}
          </h1>
          {badge}
        </div>
        {description && (
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.48, delay: 0.18, ease: EASE_OUT_SNAPPY }}
            className="mt-1 text-sm text-[var(--text-secondary)]"
          >
            {description}
          </motion.p>
        )}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  )
}
