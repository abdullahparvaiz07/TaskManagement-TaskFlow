import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export function PublicRoute({ children }) {
  const { isAuthenticated, isLoading, isRecoverySession } = useAuth()

  if (isLoading) {
    return null
  }

  if (isRecoverySession) {
    return <Navigate to="/reset-password" replace />
  }

  if (isAuthenticated) {
    return <Navigate to="/app/dashboard" replace />
  }

  return children || <Outlet />
}
