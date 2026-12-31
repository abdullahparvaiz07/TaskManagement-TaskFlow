import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'

export function ProtectedRoute({ children }) {
  const { isAuthenticated, isLoading, isRecoverySession } = useAuth()
  const location = useLocation()

  if (isLoading) {
    return null
  }

  // Prevent normal workspace navigation during an active password recovery flow
  if (isRecoverySession) {
    return <Navigate to="/reset-password" replace />
  }

  if (!isAuthenticated) {
    const requestedPath = `${location.pathname}${location.search}${location.hash}`
    return <Navigate to="/login" state={{ from: requestedPath }} replace />
  }

  return children || <Outlet />
}
