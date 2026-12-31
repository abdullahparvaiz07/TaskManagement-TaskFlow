import { useCallback, useEffect, useRef, useState } from 'react'
import { isSessionExpiredError } from '../services/dashboardService'
import {
  createTeam as createTeamService,
  deleteTeam as deleteTeamService,
  getMyTeams,
  toFriendlyTeamError,
  updateTeam as updateTeamService,
} from '../services/teamService'
import { notifyTeamDataChanged, subscribeTeamDataChanged } from '../utils/dataEvents'
import { useAuth } from './useAuth'

export function useTeams() {
  const { user, isAuthenticated, isLoading: isAuthLoading, isRecoverySession } = useAuth()
  const userId = user?.id || null

  const [teams, setTeams] = useState([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isAuthError, setIsAuthError] = useState(false)
  const [isMutating, setIsMutating] = useState(false)

  const requestIdRef = useRef(0)

  const loadTeams = useCallback(async () => {
    if (isAuthLoading) return
    if (!isAuthenticated || isRecoverySession || !userId) {
      requestIdRef.current += 1
      setTeams([])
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
      const list = await getMyTeams(userId)
      if (requestIdRef.current !== requestId) return
      setTeams(list)
    } catch (err) {
      if (requestIdRef.current !== requestId) return
      const expired = isSessionExpiredError(err)
      setIsAuthError(expired)
      setError(
        expired
          ? 'Your session has expired. Please sign in again.'
          : toFriendlyTeamError(err, 'Unable to load your teams.')
      )
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [isAuthLoading, isAuthenticated, isRecoverySession, userId])

  useEffect(() => {
    Promise.resolve().then(() => {
      setTeams([])
      loadTeams()
    })
    return () => {
      requestIdRef.current += 1
    }
  }, [userId, loadTeams])

  useEffect(() => {
    return subscribeTeamDataChanged(() => {
      loadTeams()
    })
  }, [loadTeams])

  const createTeam = async (payload) => {
    if (isMutating) return null
    setIsMutating(true)
    try {
      const created = await createTeamService(payload)
      notifyTeamDataChanged()
      return created
    } catch (err) {
      throw new Error(toFriendlyTeamError(err, 'Failed to create team.'))
    } finally {
      setIsMutating(false)
    }
  }

  const updateTeam = async (teamId, payload) => {
    if (isMutating) return null
    setIsMutating(true)
    try {
      const updated = await updateTeamService(teamId, payload)
      notifyTeamDataChanged()
      return updated
    } catch (err) {
      throw new Error(toFriendlyTeamError(err, 'Failed to update team.'))
    } finally {
      setIsMutating(false)
    }
  }

  const deleteTeam = async (teamId) => {
    if (isMutating) return null
    setIsMutating(true)
    try {
      const deletedId = await deleteTeamService(teamId)
      notifyTeamDataChanged()
      return deletedId
    } catch (err) {
      throw new Error(toFriendlyTeamError(err, 'Failed to delete team.'))
    } finally {
      setIsMutating(false)
    }
  }

  return {
    teams,
    isLoading: isAuthLoading || isLoading,
    error,
    isAuthError,
    isMutating,
    refresh: loadTeams,
    createTeam,
    updateTeam,
    deleteTeam,
  }
}
