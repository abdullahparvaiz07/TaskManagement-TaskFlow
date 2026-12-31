import { motion } from 'motion/react'
import { AlertTriangle } from 'lucide-react'
import { Link } from 'react-router-dom'
import { Card } from '../common'
import { PlaygroundLogo } from '../creative-playground/PlaygroundUI'
import { ThemeSwitcher } from '../common/ThemeSwitcher'
import { useAuth } from '../../hooks/useAuth'
import { EASE_OUT_SNAPPY } from '../../utils/motionConfig'
import { SplitTextReveal } from '../common/MotionPrimitives'

export function AuthLayout({ title, subtitle, children }) {
  const { isSupabaseConfigured } = useAuth()

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg-page)]">
      <header className="flex items-center justify-between px-4 py-4 sm:px-8">
        <div className="scale-90 origin-left">
          <PlaygroundLogo href="/" />
        </div>
        <ThemeSwitcher />
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: EASE_OUT_SNAPPY }}
          className="w-full max-w-md space-y-4"
        >
          {!isSupabaseConfigured && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                <strong>Supabase Not Configured:</strong> Add <code>VITE_SUPABASE_URL</code> and{' '}
                <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to your <code>.env</code> file to enable
                authentication.
              </span>
            </div>
          )}

          <Card className="border-[1.8px] border-[#202124] p-6 shadow-[4px_4px_0_0_#202124] dark:border-[#51594f] dark:shadow-[4px_4px_0_0_#0b100c] sm:p-8">
            <div className="mb-6">
              <h1 className="text-2xl font-extrabold tracking-tight">
                {typeof title === 'string' ? (
                  <SplitTextReveal text={title} trigger="mount" stagger={0.035} />
                ) : (
                  title
                )}
              </h1>
              {subtitle && (
                <p className="mt-1.5 text-sm text-[var(--text-secondary)]">{subtitle}</p>
              )}
            </div>
            {children}
          </Card>

          <p className="text-center text-xs text-[var(--text-muted)]">
            <Link to="/" className="hover:underline">
              ← Back to TaskFlow home
            </Link>
          </p>
        </motion.div>
      </main>
    </div>
  )
}
