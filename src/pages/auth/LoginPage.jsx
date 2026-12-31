import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import CreativeLogin from '../../components/creative-playground/CreativeLogin'
import { useAuth } from '../../hooks/useAuth'
import { useTheme } from '../../hooks/useTheme'
import { loginSchema } from '../../schemas/authSchemas'
import { getSafeRedirectPath } from '../../services/authService'

const PENDING_INVITE_KEY = 'taskflow_pending_invite_token'

export default function LoginPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const { signIn, isSupabaseConfigured } = useAuth()
  const { preference, setTheme } = useTheme()
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  const handleSignIn = async ({ email, password }) => {
    setFormError('')

    if (!isSupabaseConfigured) {
      const msg =
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to your .env file.'
      setFormError(msg)
      throw new Error(msg)
    }

    const parsed = loginSchema.safeParse({ email, password })
    if (!parsed.success) {
      const firstIssue = parsed.error.issues[0]?.message || 'Please enter a valid email and password.'
      setFormError(firstIssue)
      throw new Error(firstIssue)
    }

    setIsSubmitting(true)
    try {
      await signIn(parsed.data)
      toast.success('Welcome back!')

      const hasPendingInvite =
        typeof window !== 'undefined' && Boolean(window.sessionStorage.getItem(PENDING_INVITE_KEY))
      const requestedFrom = location.state?.from
      const destination = hasPendingInvite
        ? '/invite'
        : getSafeRedirectPath(requestedFrom, '/app/dashboard')

      navigate(destination, { replace: true })
    } catch (error) {
      const message = error?.message || 'Unable to sign in. Please check your credentials.'
      if (message.toLowerCase().includes('email not confirmed')) {
        const normalizedEmail = parsed.data.email.trim().toLowerCase()
        toast.info('Please verify your email address before signing in.')
        navigate('/verify-email', { state: { email: normalizedEmail } })
        return
      }
      const friendly = message.toLowerCase().includes('invalid login credentials')
        ? 'Invalid email address or password.'
        : message
      setFormError(friendly)
      throw new Error(friendly)
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <CreativeLogin
      homeHref="/"
      registerHref="/register"
      forgotHref="/forgot-password"
      onSignIn={handleSignIn}
      busy={isSubmitting}
      error={
        !isSupabaseConfigured
          ? 'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY to .env.'
          : formError
      }
      themePreference={preference}
      onThemeChange={setTheme}
      demo={false}
    />
  )
}
