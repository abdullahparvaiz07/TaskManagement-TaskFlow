import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, Loader2 } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '../../components/common'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { useAuth } from '../../hooks/useAuth'
import { supabase } from '../../lib/supabase'
import { exchangeAuthCode, verifyEmailOtp } from '../../services/authService'

// Shared in-flight promise map prevents React StrictMode double-mounts from consuming
// a single-use PKCE code or OTP twice, and ensures both mounts await the same result.
const inflightExchanges = new Map()
const PENDING_INVITE_KEY = 'taskflow_pending_invite_token'
const VERIFY_EMAIL_KEY = 'taskflow_pending_verify_email'

export default function AuthCallbackPage() {
  const navigate = useNavigate()
  const { setRecoveryActive, isSupabaseConfigured } = useAuth()

  // Capture URL params once per mount before stripping the URL
  const [capturedParams] = useState(() => {
    if (typeof window === 'undefined') {
      return { code: null, tokenHash: null, type: null, urlError: null }
    }
    const params = new URLSearchParams(window.location.search)
    return {
      code: params.get('code'),
      tokenHash: params.get('token_hash'),
      type: params.get('type'),
      urlError: params.get('error_description') || params.get('error'),
    }
  })

  const [status, setStatus] = useState(() =>
    !isSupabaseConfigured || !supabase ? 'error' : 'processing'
  )
  const [errorText, setErrorText] = useState(() =>
    !isSupabaseConfigured || !supabase
      ? 'Supabase is not configured in this environment.'
      : ''
  )

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return undefined
    }

    let cancelled = false
    const { code, tokenHash, type, urlError } = capturedParams

    // Strip sensitive auth parameters from browser URL promptly
    if (window.location.search || window.location.hash) {
      window.history.replaceState({}, document.title, window.location.pathname)
    }

    if (urlError) {
      Promise.resolve().then(() => {
        if (cancelled) return
        setStatus('error')
        setErrorText('This verification or recovery link has expired or is no longer valid.')
      })
      return () => {
        cancelled = true
      }
    }

    const dedupeKey = code ? `code:${code}` : tokenHash ? `otp:${tokenHash}:${type}` : null

    const getOrRunVerification = () => {
      if (dedupeKey && inflightExchanges.has(dedupeKey)) {
        return inflightExchanges.get(dedupeKey)
      }

      const promise = (async () => {
        if (code) {
          return exchangeAuthCode(code)
        }
        if (tokenHash && type) {
          return verifyEmailOtp({ tokenHash, type })
        }
        const { data } = await supabase.auth.getSession()
        if (!data?.session) {
          throw new Error('Missing or expired authentication verification parameters.')
        }
        return data
      })()

      if (dedupeKey) {
        inflightExchanges.set(dedupeKey, promise)
      }
      return promise
    }

    getOrRunVerification()
      .then((authData) => {
        if (cancelled) return

        if (typeof window !== 'undefined') {
          window.sessionStorage.removeItem(VERIFY_EMAIL_KEY)
        }

        const verifiedUserId = authData?.session?.user?.id || authData?.user?.id || null

        if (type === 'recovery') {
          if (!verifiedUserId) {
            throw new Error('Recovery session could not be established.')
          }
          setRecoveryActive(true, verifiedUserId)
          navigate('/reset-password', { replace: true })
          return
        }

        setStatus('success')
        const hasPendingInvite =
          typeof window !== 'undefined' &&
          Boolean(window.sessionStorage.getItem(PENDING_INVITE_KEY))

        navigate(hasPendingInvite ? '/invite' : '/app/dashboard', { replace: true })
      })
      .catch((err) => {
        if (cancelled) return
        setStatus('error')
        const message = err?.message || ''
        if (message.toLowerCase().includes('expired') || message.toLowerCase().includes('invalid')) {
          setErrorText('This link is invalid, expired, or has already been used.')
        } else {
          setErrorText(message || 'Could not complete authentication verification.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [capturedParams, isSupabaseConfigured, navigate, setRecoveryActive])

  return (
    <AuthLayout
      title={
        status === 'processing'
          ? 'Verifying your link'
          : status === 'success'
            ? 'Verification complete'
            : 'Verification failed'
      }
      subtitle="TaskFlow authentication callback"
    >
      {status === 'processing' && (
        <div className="flex flex-col items-center gap-3 py-6 text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary-500" />
          <p className="text-sm text-[var(--text-secondary)]">
            Completing secure verification, please wait...
          </p>
        </div>
      )}

      {status === 'success' && (
        <div className="flex flex-col items-center gap-3 py-4 text-center">
          <CheckCircle2 className="h-10 w-10 text-emerald-500" />
          <p className="text-sm text-[var(--text-secondary)]">
            Your email is verified. Redirecting to your workspace...
          </p>
        </div>
      )}

      {status === 'error' && (
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
            <AlertCircle className="h-6 w-6" />
          </div>
          <p className="text-sm text-[var(--text-secondary)]">{errorText}</p>
          <div className="flex flex-col gap-2 pt-2">
            <Link to="/login">
              <Button className="w-full">Go to Login</Button>
            </Link>
            <Link to="/verify-email">
              <Button variant="outline" className="w-full">
                Request New Verification Link
              </Button>
            </Link>
          </div>
        </div>
      )}
    </AuthLayout>
  )
}
