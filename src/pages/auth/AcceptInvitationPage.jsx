import { useEffect, useState } from 'react'
import { AlertCircle, CheckCircle2, LogOut, Users } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button, PageSkeleton } from '../../components/common'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { useAuth } from '../../hooks/useAuth'
import { acceptTeamInvitationRpc } from '../../services/authService'

const PENDING_INVITE_KEY = 'taskflow_pending_invite_token'

export default function AcceptInvitationPage() {
  const navigate = useNavigate()
  const { user, isAuthenticated, isLoading, isRecoverySession, signOut } = useAuth()

  const [token, setToken] = useState(() => {
    if (typeof window === 'undefined') return ''
    const urlParams = new URLSearchParams(window.location.search)
    const fromUrl = urlParams.get('token')?.trim()
    if (fromUrl) {
      window.sessionStorage.setItem(PENDING_INVITE_KEY, fromUrl)
      return fromUrl
    }
    return window.sessionStorage.getItem(PENDING_INVITE_KEY) || ''
  })

  const [submitting, setSubmitting] = useState(false)
  const [acceptedTeamId, setAcceptedTeamId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')

  // Remove sensitive token parameter from browser URL promptly
  useEffect(() => {
    if (typeof window !== 'undefined' && window.location.search) {
      window.history.replaceState({}, document.title, window.location.pathname)
    }
  }, [])

  const clearToken = () => {
    if (typeof window !== 'undefined') {
      window.sessionStorage.removeItem(PENDING_INVITE_KEY)
    }
    setToken('')
  }

  const handleAccept = async () => {
    if (submitting || !token) return
    setErrorMessage('')
    setSubmitting(true)
    try {
      const teamId = await acceptTeamInvitationRpc(token)
      clearToken()
      setAcceptedTeamId(teamId)
      toast.success('Team invitation accepted!')
    } catch (error) {
      const msg = error?.message || 'Unable to accept invitation.'
      setErrorMessage(msg)
    } finally {
      setSubmitting(false)
    }
  }

  const handleSwitchAccount = async () => {
    // Keep pending token in sessionStorage while switching to the invited account
    await signOut()
    navigate('/login', { state: { from: '/invite' }, replace: true })
  }

  if (isLoading) {
    return (
      <AuthLayout title="Team Invitation" subtitle="Preparing invitation details...">
        <PageSkeleton />
      </AuthLayout>
    )
  }

  if (isRecoverySession) {
    return (
      <AuthLayout
        title="Complete password reset first"
        subtitle="Your invitation is preserved while you finish resetting your password."
      >
        <Link to="/reset-password">
          <Button className="w-full">Continue to Reset Password</Button>
        </Link>
      </AuthLayout>
    )
  }

  if (!token && !acceptedTeamId) {
    return (
      <AuthLayout
        title="No invitation token found"
        subtitle="Open the full invitation link shared by your team owner or admin."
      >
        <div className="space-y-4 text-center">
          <Link to={isAuthenticated ? '/app/dashboard' : '/'}>
            <Button className="w-full">
              {isAuthenticated ? 'Go to Dashboard' : 'Back to Home'}
            </Button>
          </Link>
        </div>
      </AuthLayout>
    )
  }

  if (acceptedTeamId) {
    return (
      <AuthLayout
        title="Welcome to the team!"
        subtitle="Your membership has been recorded securely in Supabase."
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-xs text-[var(--text-secondary)]">
            Note: Real team workspace lists will be connected in Phase 5. Your membership is saved
            and active in the database.
          </p>
          <Link to="/app/teams">
            <Button className="w-full">Continue to Workspace</Button>
          </Link>
        </div>
      </AuthLayout>
    )
  }

  if (!isAuthenticated) {
    return (
      <AuthLayout
        title="You're invited to a team"
        subtitle="Sign in or create an account with the invited email address to accept."
      >
        <div className="space-y-3">
          <Link to="/login" state={{ from: '/invite' }}>
            <Button className="w-full">Sign In to Accept</Button>
          </Link>
          <Link to="/register">
            <Button variant="outline" className="w-full">
              Create Account
            </Button>
          </Link>
          <Button
            variant="ghost"
            className="w-full text-xs"
            onClick={() => {
              clearToken()
              navigate('/')
            }}
          >
            Cancel Invitation
          </Button>
        </div>
      </AuthLayout>
    )
  }

  const isEmailConfirmed = Boolean(user?.email_confirmed_at)

  return (
    <AuthLayout
      title="Accept Team Invitation"
      subtitle={`Signed in as ${user?.email || 'authenticated user'}`}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-xl border border-primary-500/20 bg-primary-500/10 p-4 text-xs text-[var(--text-secondary)]">
          <Users className="mt-0.5 h-5 w-5 shrink-0 text-primary-600 dark:text-primary-400" />
          <p>
            Confirm below to join this team. Role assignment is verified securely by the database.
          </p>
        </div>

        {!isEmailConfirmed && (
          <div className="flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2.5 text-xs text-amber-700 dark:text-amber-300">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>Your email address must be verified before accepting team invitations.</span>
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
          onClick={handleAccept}
          loading={submitting}
          disabled={submitting || !isEmailConfirmed}
          className="w-full"
          size="lg"
        >
          Accept Invitation
        </Button>

        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" size="sm" onClick={handleSwitchAccount}>
            <LogOut className="h-3.5 w-3.5" />
            Switch Account
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              clearToken()
              navigate('/app/dashboard')
            }}
          >
            Cancel
          </Button>
        </div>
      </div>
    </AuthLayout>
  )
}
