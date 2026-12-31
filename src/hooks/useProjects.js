import { useCallback, useEffect, useRef, useState } from 'react'
import { isSessionExpiredError } from '../services/dashboardService'
import {
  createPersonalProject,
  deletePersonalProject,
  getPersonalProjects,
  toFriendlyProjectError,
  updatePersonalProject,
} from '../services/projectService'
import { notifyPersonalDataChanged, subscribePersonalDataChanged } from '../utils/dataEvents'
import { useAuth } from './useAuth'

export function useProjects() {
  const { user, isAuthenticated, isLoading: isAuthLoading, isRecoverySession } = useAuth()
  const userId = user?.id || null

  const [projects, setProjects] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isAuthError, setIsAuthError] = useState(false)
  const [isMutating, setIsMutating] = useState(false)

  const requestIdRef = useRef(0)

  const loadProjects = useCallback(async () => {
    if (isAuthLoading) return

    if (!isAuthenticated || isRecoverySession || !userId) {
      requestIdRef.current += 1
      setProjects([])
      setError(null)
      setIsAuthError(false)
      setIsLoading(false)
      return
    }

    const requestId = ++requestIdRef.current
    setIsLoading(true)
    setError(null)
    setIsAuthError(false)

    try {
      const list = await getPersonalProjects(userId)
      if (requestIdRef.current !== requestId) return
      setProjects(list)
    } catch (err) {
      if (requestIdRef.current !== requestId) return
      const expired = isSessionExpiredError(err)
      setIsAuthError(expired)
      setError(
        expired
          ? 'Your session has expired. Please sign in again.'
          : toFriendlyProjectError(err, 'Unable to load personal projects.')
      )
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [isAuthLoading, isAuthenticated, isRecoverySession, userId])

  useEffect(() => {
    Promise.resolve().then(() => {
      setProjects([])
      loadProjects()
    })
    return () => {
      requestIdRef.current += 1
    }
  }, [userId, loadProjects])

  useEffect(() => {
    return subscribePersonalDataChanged(() => {
      loadProjects()
    })
  }, [loadProjects])

  const createProject = async (payload) => {
    if (isMutating) return null
    setIsMutating(true)
    try {
      const created = await createPersonalProject(userId, payload)
      notifyPersonalDataChanged()
      return created
    } catch (err) {
      throw new Error(toFriendlyProjectError(err, 'Failed to create project.'))
    } finally {
      setIsMutating(false)
    }
  }

  const updateProject = async (projectId, updates) => {
    if (isMutating) return null
    setIsMutating(true)
    try {
      const updated = await updatePersonalProject(userId, projectId, updates)
      notifyPersonalDataChanged()
      return updated
    } catch (err) {
      throw new Error(toFriendlyProjectError(err, 'Failed to update project.'))
    } finally {
      setIsMutating(false)
    }
  }

  const removeProject = async (projectId) => {
    if (isMutating) return null
    setIsMutating(true)
    try {
      const removedId = await deletePersonalProject(userId, projectId)
      notifyPersonalDataChanged()
      return removedId
    } catch (err) {
      throw new Error(toFriendlyProjectError(err, 'Failed to delete project.'))
    } finally {
      setIsMutating(false)
    }
  }

  return {
    projects,
    isLoading: isAuthLoading || isLoading,
    error,
    isAuthError,
    isMutating,
    refresh: loadProjects,
    createProject,
    updateProject,
    removeProject,
  }
}
