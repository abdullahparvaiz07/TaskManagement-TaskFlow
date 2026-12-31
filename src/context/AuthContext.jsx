import { useCallback, useEffect, useRef, useState } from 'react'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import {
  sendPasswordResetEmail,
  signInWithEmail,
  signOutCurrentUser,
  signUpWithEmail,
  updateCurrentUserPassword,
} from '../services/authService'
import { getOrEnsureProfile, updateOwnProfile } from '../services/profileService'
import { AuthContext } from './authContextObject'

const RECOVERY_STORAGE_KEY = 'taskflow_recovery_user_id'

function readRecoveryUserId() {
  if (typeof window === 'undefined') return null
  return window.sessionStorage.getItem(RECOVERY_STORAGE_KEY)
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [profile, setProfile] = useState(null)
  const [isLoading, setIsLoading] = useState(isSupabaseConfigured)
  const [isProfileLoading, setIsProfileLoading] = useState(false)
  const [recoveryUserId, setRecoveryUserIdState] = useState(readRecoveryUserId)
  const [authError, setAuthError] = useState(null)

  const profileRequestIdRef = useRef(0)

  const setRecoveryActive = useCallback((active, targetUserId = null) => {
    if (typeof window !== 'undefined') {
      if (active && targetUserId) {
        window.sessionStorage.setItem(RECOVERY_STORAGE_KEY, targetUserId)
      } else {
        window.sessionStorage.removeItem(RECOVERY_STORAGE_KEY)
      }
    }
    setRecoveryUserIdState(active && targetUserId ? targetUserId : null)
  }, [])

  // Recovery session is only valid when tied to the currently authenticated user
  const isRecoverySession = Boolean(user?.id && recoveryUserId && user.id === recoveryUserId)

  // Initialize session and subscribe to auth state changes synchronously
  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      return undefined
    }

    let mounted = true

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (!mounted) return
        if (error) {
          setAuthError(error.message)
          setSession(null)
          setUser(null)
          setRecoveryActive(false)
        } else {
          const nextUser = data.session?.user ?? null
          setSession(data.session ?? null)
          setUser(nextUser)
          const storedRecoveryUid = readRecoveryUserId()
          if (storedRecoveryUid && storedRecoveryUid !== nextUser?.id) {
            setRecoveryActive(false)
          }
        }
        setIsLoading(false)
      })
      .catch((err) => {
        if (!mounted) return
        setAuthError(err?.message || 'Unable to initialize authentication session.')
        setIsLoading(false)
      })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      if (!mounted) return

      const nextUser = nextSession?.user ?? null
      setSession(nextSession ?? null)
      setUser((prevUser) => {
        if (prevUser?.id !== nextUser?.id) {
          // Clear previous account's profile and stale recovery state immediately on switch
          setProfile(null)
          if (event !== 'PASSWORD_RECOVERY') {
            setRecoveryActive(false)
          }
        }
        return nextUser
      })

      if (event === 'PASSWORD_RECOVERY' && nextUser?.id) {
        setRecoveryActive(true, nextUser.id)
      } else if (event === 'SIGNED_OUT') {
        setRecoveryActive(false)
        setProfile(null)
      }

      setIsLoading(false)
    })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [setRecoveryActive])

  // Fetch profile outside onAuthStateChange with stale-request protection
  const loadProfileForUser = useCallback(async (targetUserId) => {
    if (!targetUserId || !isSupabaseConfigured || !supabase) {
      setProfile(null)
      setIsProfileLoading(false)
      return null
    }

    const requestId = ++profileRequestIdRef.current
    setIsProfileLoading(true)

    try {
      const loaded = await getOrEnsureProfile(targetUserId)
      if (profileRequestIdRef.current === requestId) {
        setProfile(loaded)
        setAuthError(null)
      }
      return loaded
    } catch (err) {
      if (profileRequestIdRef.current === requestId) {
        setAuthError(err?.message || 'Failed to load user profile.')
      }
      return null
    } finally {
      if (profileRequestIdRef.current === requestId) {
        setIsProfileLoading(false)
      }
    }
  }, [])

  useEffect(() => {
    if (!user?.id || !isSupabaseConfigured || !supabase) {
      return undefined
    }

    const requestId = ++profileRequestIdRef.current
    let active = true

    Promise.resolve()
      .then(() => {
        if (active && profileRequestIdRef.current === requestId) {
          setIsProfileLoading(true)
        }
        return getOrEnsureProfile(user.id)
      })
      .then((loaded) => {
        if (active && profileRequestIdRef.current === requestId) {
          setProfile(loaded)
          setAuthError(null)
        }
      })
      .catch((err) => {
        if (active && profileRequestIdRef.current === requestId) {
          setAuthError(err?.message || 'Failed to load user profile.')
        }
      })
      .finally(() => {
        if (active && profileRequestIdRef.current === requestId) {
          setIsProfileLoading(false)
        }
      })

    return () => {
      active = false
      profileRequestIdRef.current += 1
    }
  }, [user?.id])

  const signUp = async (payload) => {
    setAuthError(null)
    return signUpWithEmail(payload)
  }

  const signIn = async (payload) => {
    setAuthError(null)
    setRecoveryActive(false)
    return signInWithEmail(payload)
  }

  const signOut = async () => {
    setAuthError(null)
    setRecoveryActive(false)
    await signOutCurrentUser()
    setSession(null)
    setUser(null)
    setProfile(null)
  }

  const resetPassword = async (email) => {
    setAuthError(null)
    return sendPasswordResetEmail(email)
  }

  const updatePassword = async (newPassword) => {
    setAuthError(null)
    const result = await updateCurrentUserPassword(newPassword)
    // Sign out after password reset so user logs in cleanly with new credentials
    setRecoveryActive(false)
    await signOutCurrentUser()
    setSession(null)
    setUser(null)
    setProfile(null)
    return result
  }

  const refreshProfile = async () => {
    if (!user?.id) return null
    return loadProfileForUser(user.id)
  }

  const updateProfile = async (updates) => {
    if (!user?.id) throw new Error('Not authenticated.')
    const updated = await updateOwnProfile(user.id, updates)
    setProfile(updated)
    return updated
  }

  const isAuthenticated = Boolean(session && user)
  const isSystemAdmin = Boolean(
    isAuthenticated && !isRecoverySession && profile?.is_system_admin === true
  )

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        isAuthenticated,
        isSystemAdmin,
        isLoading,
        isProfileLoading,
        isRecoverySession,
        setRecoveryActive,
        authError,
        isSupabaseConfigured,
        signUp,
        signIn,
        signOut,
        resetPassword,
        updatePassword,
        refreshProfile,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}
