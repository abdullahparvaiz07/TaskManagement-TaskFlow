import { Suspense, lazy } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import { TaskFlowLoader } from '../components/common/TaskFlowLoader'
import { AppLayout } from '../components/layout/AppLayout'
import { AdminRoute } from './AdminRoute'
import { ProtectedRoute } from './ProtectedRoute'
import { PublicRoute } from './PublicRoute'

const LandingPage = lazy(() => import('../pages/LandingPage'))
const LoginPage = lazy(() => import('../pages/auth/LoginPage'))
const RegisterPage = lazy(() => import('../pages/auth/RegisterPage'))
const ForgotPasswordPage = lazy(() => import('../pages/auth/ForgotPasswordPage'))
const VerifyEmailPage = lazy(() => import('../pages/auth/VerifyEmailPage'))
const AuthCallbackPage = lazy(() => import('../pages/auth/AuthCallbackPage'))
const ResetPasswordPage = lazy(() => import('../pages/auth/ResetPasswordPage'))
const AcceptInvitationPage = lazy(() => import('../pages/auth/AcceptInvitationPage'))

const DashboardPage = lazy(() => import('../pages/app/DashboardPage'))
const MyTasksPage = lazy(() => import('../pages/app/MyTasksPage'))
const KanbanPage = lazy(() => import('../pages/app/KanbanPage'))
const CalendarPage = lazy(() => import('../pages/app/CalendarPage'))
const TeamsPage = lazy(() => import('../pages/app/TeamsPage'))
const ProjectsPage = lazy(() => import('../pages/app/ProjectsPage'))
const NotificationsPage = lazy(() => import('../pages/app/NotificationsPage'))
const AnalyticsPage = lazy(() => import('../pages/app/AnalyticsPage'))
const ProfilePage = lazy(() => import('../pages/app/ProfilePage'))
const SettingsPage = lazy(() => import('../pages/app/SettingsPage'))
const AdminPage = lazy(() => import('../pages/app/AdminPage'))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'))

function RouteFallback() {
  return <TaskFlowLoader visible />
}

export default function AppRouter() {
  return (
    <BrowserRouter>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          {/* Public Landing */}
          <Route path="/" element={<LandingPage />} />

          {/* Public Auth Routes (redirect authenticated users to /app/dashboard) */}
          <Route element={<PublicRoute />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
          </Route>

          {/* Email Verification, Callback, Recovery & Invitation Routes */}
          <Route path="/forgot-password" element={<ForgotPasswordPage />} />
          <Route path="/verify-email" element={<VerifyEmailPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route path="/invite" element={<AcceptInvitationPage />} />
          <Route path="/accept-invitation" element={<AcceptInvitationPage />} />

          {/* Protected Workspace Routes */}
          <Route element={<ProtectedRoute />}>
            <Route path="/app" element={<AppLayout />}>
              <Route index element={<DashboardPage />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="tasks" element={<MyTasksPage />} />
              <Route path="kanban" element={<KanbanPage />} />
              <Route path="calendar" element={<CalendarPage />} />
              <Route path="teams" element={<TeamsPage />} />
              <Route path="projects" element={<ProjectsPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="analytics" element={<AnalyticsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route element={<AdminRoute />}>
                <Route path="admin" element={<AdminPage />} />
              </Route>
            </Route>
          </Route>

          {/* 404 Fallback */}
          <Route path="*" element={<NotFoundPage />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
