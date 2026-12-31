import { describe, expect, it } from 'vitest'
import { getSafeRedirectPath } from '../services/authService'
import { loginSchema, registerSchema, resetPasswordSchema } from '../schemas/authSchemas'

describe('authSecurity', () => {
  it('allows only safe internal TaskFlow routes and rejects open redirects', () => {
    expect(getSafeRedirectPath('/app/tasks')).toBe('/app/tasks')
    expect(getSafeRedirectPath('/app/notifications?task=123')).toBe(
      '/app/notifications?task=123',
    )

    expect(getSafeRedirectPath('https://evil.example/phish')).toBe('/app/dashboard')
    expect(getSafeRedirectPath('//evil.example/phish')).toBe('/app/dashboard')
    expect(getSafeRedirectPath('/\\evil.example')).toBe('/app/dashboard')
    expect(getSafeRedirectPath('/%2f/evil.example')).toBe('/app/dashboard')
    expect(getSafeRedirectPath('/login')).toBe('/app/dashboard')
    expect(getSafeRedirectPath('')).toBe('/app/dashboard')
  })

  it('validates login, registration, and password reset schemas', () => {
    expect(
      loginSchema.safeParse({ email: 'user@example.com', password: 'secret1' }).success,
    ).toBe(true)
    expect(
      loginSchema.safeParse({ email: 'not-an-email', password: '123' }).success,
    ).toBe(false)

    expect(
      registerSchema.safeParse({
        fullName: 'Alice Doe',
        email: 'alice@example.com',
        password: 'Password1',
        confirmPassword: 'Password1',
        acceptTerms: true,
      }).success,
    ).toBe(true)

    expect(
      registerSchema.safeParse({
        fullName: 'Alice Doe',
        email: 'alice@example.com',
        password: 'Password1',
        confirmPassword: 'Password2',
        acceptTerms: true,
      }).success,
    ).toBe(false)

    expect(
      resetPasswordSchema.safeParse({
        password: 'weak',
        confirmPassword: 'weak',
      }).success,
    ).toBe(false)
  })
})
