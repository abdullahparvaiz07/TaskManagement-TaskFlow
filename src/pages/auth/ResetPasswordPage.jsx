import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button, Input, PageSkeleton } from '../../components/common'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { useAuth } from '../../hooks/useAuth'
import { resetPasswordSchema } from '../../schemas/authSchemas'

export default function ResetPasswordPage() {
  const navigate = useNavigate()
  const { isAuthenticated, isLoading, isRecoverySession, updatePassword } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [formError, setFormError] = useState('')
  const [completed, setCompleted] = useState(false)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: {
      password: '',
      confirmPassword: '',
    },
  })

  const onSubmit = async (values) => {
    setFormError('')
    try {
      await updatePassword(values.password)
      setCompleted(true)
      toast.success('Password updated', {
        description: 'Please sign in with your new password.',
      })
      navigate('/login', { replace: true })
    } catch (error) {
      setFormError(
        error?.message || 'Unable to update password. Your recovery link may have expired.'
      )
    }
  }

  if (isLoading) {
    return (
      <AuthLayout title="Set new password" subtitle="Checking recovery session...">
        <PageSkeleton />
      </AuthLayout>
    )
  }

  // Do not grant recovery access without a validated Supabase recovery session
  if (!completed && (!isAuthenticated || !isRecoverySession)) {
    return (
      <AuthLayout
        title="Invalid or expired link"
        subtitle="Password reset requires a valid recovery session."
      >
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-red-500/10 text-red-500">
            <AlertCircle className="h-6 w-6" />
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            This password recovery session is missing, expired, or has already been completed.
          </p>
          <div className="flex flex-col gap-2">
            <Link to="/forgot-password">
              <Button className="w-full">Request New Reset Link</Button>
            </Link>
            <Link to="/login">
              <Button variant="outline" className="w-full">
                Back to Login
              </Button>
            </Link>
          </div>
        </div>
      </AuthLayout>
    )
  }

  if (completed) {
    return (
      <AuthLayout title="Password updated" subtitle="Your password has been changed.">
        <div className="space-y-4 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-500">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <p className="text-sm text-[var(--text-secondary)]">
            For security, you have been signed out. Please sign in with your new password.
          </p>
          <Link to="/login">
            <Button className="w-full">Continue to Login</Button>
          </Link>
        </div>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout
      title="Set a new password"
      subtitle="Choose a strong password for your TaskFlow account."
    >
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        {formError && (
          <div
            role="alert"
            className="flex items-start gap-2.5 rounded-xl border border-red-500/30 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-700 dark:text-red-300"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <Input
          label="New Password"
          type={showPassword ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="At least 8 characters with a letter & number"
          leftIcon={<Lock className="h-4 w-4" />}
          error={errors.password?.message}
          rightElement={
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          {...register('password')}
        />

        <Input
          label="Confirm New Password"
          type={showConfirm ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Re-enter your new password"
          leftIcon={<Lock className="h-4 w-4" />}
          error={errors.confirmPassword?.message}
          rightElement={
            <button
              type="button"
              onClick={() => setShowConfirm((prev) => !prev)}
              aria-label={showConfirm ? 'Hide password' : 'Show password'}
              className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          }
          {...register('confirmPassword')}
        />

        <Button type="submit" loading={isSubmitting} disabled={isSubmitting} className="w-full" size="lg">
          Update Password
        </Button>
      </form>
    </AuthLayout>
  )
}
