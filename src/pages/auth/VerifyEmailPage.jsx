import { useEffect, useState } from 'react'
import { AlertCircle, ArrowLeft, CheckCircle2, Mail, RefreshCw } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'
import { toast } from 'sonner'
import { Button, Input } from '../../components/common'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { useAuth } from '../../hooks/useAuth'
import { maskEmail, resendConfirmationEmail } from '../../services/authService'

const VERIFY_EMAIL_KEY = 'taskflow_pending_verify_email'
const COOLDOWN_KEY = 'taskflow_resend_cooldown_until'
const COOLDOWN_SECONDS = 60

function getRemainingCooldown() {
  if (typeof window === 'undefined') return 0
  const until = Number(window.sessionStorage.getItem(COOLDOWN_KEY) || 0)
  const diff = Math.ceil((until - Date.now()) / 1000)
  return diff > 0 ? diff : 0
}

export default function VerifyEmailPage() {
  const location = useLocation()
  const { isSupabaseConfigured } = useAuth()

  const initialEmail =
    location.state?.email ||
    (typeof window !== 'undefined' ? window.sessionStorage.getItem(VERIFY_EMAIL_KEY) : '') ||
    ''

  const [storedEmail] = useState(initialEmail)
  const [manualEmail, setManualEmail] = useState('')
  const [cooldown, setCooldown] = useState(getRemainingCooldown)
  const [sending, setSending] = useState(false)
  const [statusMessage, setStatusMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')

  useEffect(() => {
    if (cooldown <= 0) return undefined
    const timer = window.setInterval(() => {
      setCooldown(getRemainingCooldown())
    }, 1000)
    return () => window.clearInterval(timer)
  }, [cooldown])

  const effectiveEmail = (storedEmail || manualEmail).trim().toLowerCase()

  const handleResend = async () => {
    if (sending || cooldown > 0) return
    setErrorMessage('')
    setStatusMessage('')

    if (!effectiveEmail || !effectiveEmail.includes('@')) {
      setErrorMessage('Please enter a valid email address to resend confirmation.')
      return
    }

    setSending(true)
    try {
      await resendConfirmationEmail(effectiveEmail)
      const until = Date.now() + COOLDOWN_SECONDS * 1000
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(COOLDOWN_KEY, String(until))
      }
      setCooldown(COOLDOWN_SECONDS)
      setStatusMessage('If this email is awaiting confirmation, a new link has been sent.')
      toast.success('Verification email requested')
    } catch (error) {
      const msg = error?.message || ''
      if (msg.toLowerCase().includes('rate limit') || error?.status === 429) {
        setErrorMessage('Email rate limit reached. Please wait before requesting another link.')
      } else {
        setErrorMessage(msg || 'Unable to resend verification email right now.')
      }
    } finally {
      setSending(false)
    }
  }

  return (
    <AuthLayout
      title="Check your email"
      subtitle="Confirm your email address to activate your TaskFlow account."
    >
      <div className="space-y-5">
        <div className="flex items-start gap-3 rounded-xl border border-primary-500/20 bg-primary-500/10 p-4 text-sm text-[var(--text-primary)]">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-primary-600 dark:text-primary-400" />
          <div className="space-y-1">
            <p className="font-medium">
              Confirmation instructions sent to{' '}
              <span className="font-semibold">
                {storedEmail ? maskEmail(storedEmail) : 'your email address'}
              </span>
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Click the verification link in your inbox. If you open the link in another browser or
              device, you can sign in right after confirmation.
            </p>
          </div>
        </div>

        {!storedEmail && (
          <Input
            label="Email Address"
            type="email"
            placeholder="Re-enter your email to resend"
            value={manualEmail}
            onChange={(e) => setManualEmail(e.target.value)}
            leftIcon={<Mail className="h-4 w-4" />}
          />
        )}

        {statusMessage && (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-700 dark:text-emerald-300">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{statusMessage}</span>
          </div>
        )}

        {errorMessage && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        <Button
          onClick={handleResend}
          loading={sending}
          disabled={!isSupabaseConfigured || sending || cooldown > 0}
          variant="outline"
          className="w-full"
        >
          <RefreshCw className="h-4 w-4" />
          {cooldown > 0
            ? `Resend available in ${cooldown}s`
            : 'Resend Verification Email'}
        </Button>

        <div className="pt-2 text-center">
          <Link
            to="/login"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
          >
            <ArrowLeft className="h-4 w-4" />
            Return to Login
          </Link>
        </div>
      </div>
    </AuthLayout>
  )
}
