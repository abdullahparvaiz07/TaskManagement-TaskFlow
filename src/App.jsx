import { MotionConfig } from 'motion/react'
import { Toaster } from 'sonner'
import { ErrorBoundary } from './components/common/ErrorBoundary'
import { TaskFlowLoader } from './components/common/TaskFlowLoader'
import { AuthProvider } from './context/AuthContext'
import { NotificationProvider } from './context/NotificationContext'
import { ThemeProvider } from './context/ThemeContext'
import { WorkspaceProvider } from './context/WorkspaceContext'
import { useAuth } from './hooks/useAuth'
import { useTheme } from './hooks/useTheme'
import AppRouter from './routes/AppRouter'

function StartupLoaderOverlay() {
  const { isLoading } = useAuth()
  return <TaskFlowLoader visible={isLoading} />
}

function AppContent() {
  const { theme } = useTheme()

  return (
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <WorkspaceProvider>
          <NotificationProvider>
            <StartupLoaderOverlay />
            <AppRouter />
            <Toaster position="top-right" richColors closeButton theme={theme} />
          </NotificationProvider>
        </WorkspaceProvider>
      </AuthProvider>
    </MotionConfig>
  )
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <AppContent />
      </ThemeProvider>
    </ErrorBoundary>
  )
}
