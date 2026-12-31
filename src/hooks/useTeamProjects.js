import { useCallback, useEffect, useRef, useState } from 'react'
import { isSessionExpiredError } from '../services/dashboardService'
import {
  createTeamProject,
  deleteTeamProject,
  getTeamProjects,
  toFriendlyProjectError,
  updateTeamProject,
} from '../services/projectService'
import { notifyTeamDataChanged, subscribeTeamDataChanged } from '../utils/dataEvents'
import { useAuth } from './useAuth'

export function useTeamProjects(teamIdFilter = 'all') {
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
      const list = await getTeamProjects(teamIdFilter)
      if (requestIdRef.current !== requestId) return
      setProjects(list)
    } catch (err) {
      if (requestIdRef.current !== requestId) return
      const expired = isSessionExpiredError(err)
      setIsAuthError(expired)
      setError(
        expired
          ? 'Your session has expired. Please sign in again.'
          : toFriendlyProjectError(err, 'Unable to load team projects.')
      )
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [isAuthLoading, isAuthenticated, isRecoverySession, userId, teamIdFilter])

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
    return subscribeTeamDataChanged(() => {
      loadProjects()
    })
  }, [loadProjects])

  const createProject = async (payload) => {
    if (isMutating) return null
    setIsMutating(true)
    try {
      const created = await createTeamProject(userId, payload)
      notifyTeamDataChanged()
      return created
    } catch (err) {
      throw new Error(toFriendlyProjectError(err, 'Failed to create team project.'))
    } finally {
      setIsMutating(false)
    }
  }

  const updateProject = async (projectId, updates) => {
    if (isMutating) return null
    setIsMutating(true)
    try {
      const updated = await updateTeamProject(projectId, updates)
      notifyTeamDataChanged()
      return updated
    } catch (err) {
      throw new Error(toFriendlyProjectError(err, 'Failed to update team project.'))
    } finally {
      setIsMutating(false)
    }
  }

  const removeProject = async (projectId) => {
    if (isMutating) return null
    setIsMutating(true)
    try {
      const id = await deleteTeamProject(projectId)
      notifyTeamDataChanged()
      return id
    } catch (err) {
      throw new Error(toFriendlyProjectError(err, 'Failed to delete team project.'))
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
