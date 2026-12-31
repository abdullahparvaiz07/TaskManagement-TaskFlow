import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { AlertCircle, Eye, EyeOff, Lock, Mail, User } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Button, Checkbox, Input } from '../../components/common'
import { AuthLayout } from '../../components/layout/AuthLayout'
import { useAuth } from '../../hooks/useAuth'
import { registerSchema } from '../../schemas/authSchemas'

const VERIFY_EMAIL_KEY = 'taskflow_pending_verify_email'

export default function RegisterPage() {
  const navigate = useNavigate()
  const { signUp, isSupabaseConfigured } = useAuth()
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [formError, setFormError] = useState('')

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      email: '',
      password: '',
      confirmPassword: '',
      acceptTerms: false,
    },
  })

  const onSubmit = async (values) => {
    setFormError('')
    try {
      const data = await signUp({
        fullName: values.fullName,
        email: values.email,
        password: values.password,
      })

      const normalizedEmail = values.email.trim().toLowerCase()

      if (data?.session) {
        toast.success('Account created!', {
          description: `Welcome to TaskFlow, ${values.fullName.trim()}.`,
        })
        navigate('/app/dashboard', { replace: true })
        return
      }

      // Email confirmation required: retain email temporarily for resend support
      if (typeof window !== 'undefined') {
        window.sessionStorage.setItem(VERIFY_EMAIL_KEY, normalizedEmail)
      }
      toast.success('Verification email sent', {
        description: 'Please check your inbox to confirm your account.',
      })
      navigate('/verify-email', {
        replace: true,
        state: { email: normalizedEmail },
      })
    } catch (error) {
      setFormError(
        error?.message || 'Unable to create your account right now. Please try again.'
      )
    }
  }

  return (
    <AuthLayout
      title="Create your account"
      subtitle="Start organizing personal tasks and team projects securely."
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
          label="Full Name"
          type="text"
          autoComplete="name"
          placeholder="Alex Rivera"
          leftIcon={<User className="h-4 w-4" />}
          error={errors.fullName?.message}
          {...register('fullName')}
        />

        <Input
          label="Email Address"
          type="email"
          autoComplete="email"
          placeholder="you@example.com"
          leftIcon={<Mail className="h-4 w-4" />}
          error={errors.email?.message}
          {...register('email')}
        />

        <Input
          label="Password"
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
          label="Confirm Password"
          type={showConfirm ? 'text' : 'password'}
          autoComplete="new-password"
          placeholder="Re-enter your password"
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

        <div className="space-y-1">
          <Checkbox
            label="I agree to the TaskFlow Terms of Service and Privacy Policy"
            {...register('acceptTerms')}
          />
          {errors.acceptTerms?.message && (
            <p className="text-xs font-medium text-red-500">{errors.acceptTerms.message}</p>
          )}
        </div>

        <Button
          type="submit"
          loading={isSubmitting}
          disabled={!isSupabaseConfigured || isSubmitting}
          className="w-full"
          size="lg"
        >
          Create Account
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-[var(--text-secondary)]">
        Already have an account?{' '}
        <Link
          to="/login"
          className="font-semibold text-primary-600 hover:underline dark:text-primary-400"
        >
          Sign in
        </Link>
      </p>
    </AuthLayout>
  )
}
