import { Navigate, Outlet } from 'react-router-dom'
import { TaskFlowLoader } from '../components/common/TaskFlowLoader'
import { useAuth } from '../hooks/useAuth'

/**
 * Route guard for System Administrator pages.
 * NOTE: UI route guarding is for UX only; Supabase RLS (`public.is_system_admin()`)
 * enforces real server-side authorization on every database query and mutation.
 */
export function AdminRoute() {
  const { isAuthenticated, isLoading, isProfileLoading, isRecoverySession, isSystemAdmin } =
    useAuth()

  if (isLoading || isProfileLoading) {
    return <TaskFlowLoader visible message="Verifying administrator access..." />
  }

  if (isRecoverySession) {
    return <Navigate to="/reset-password" replace />
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />
  }

  if (!isSystemAdmin) {
    return <Navigate to="/app/dashboard" replace />
  }

  return <Outlet />
}
