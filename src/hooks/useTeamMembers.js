import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getTeamMembers,
  leaveTeam as leaveTeamService,
  removeTeamMember as removeTeamMemberService,
  toFriendlyTeamError,
  updateTeamMemberRole as updateTeamMemberRoleService,
} from '../services/teamService'
import { notifyTeamDataChanged, subscribeTeamDataChanged } from '../utils/dataEvents'
import { useAuth } from './useAuth'

export function useTeamMembers(teamId) {
  const { user } = useAuth()
  const userId = user?.id || null

  const [members, setMembers] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [isMutating, setIsMutating] = useState(false)
  const requestIdRef = useRef(0)

  const loadMembers = useCallback(async () => {
    if (!teamId || !userId) {
      requestIdRef.current += 1
      setMembers([])
      setError(null)
      setIsLoading(false)
      return
    }

    const requestId = ++requestIdRef.current
    setIsLoading(true)
    setError(null)

    try {
      const list = await getTeamMembers(teamId)
      if (requestIdRef.current !== requestId) return
      setMembers(list)
    } catch (err) {
      if (requestIdRef.current !== requestId) return
      setError(toFriendlyTeamError(err, 'Unable to load team members.'))
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [teamId, userId])

  useEffect(() => {
    Promise.resolve().then(() => {
      setMembers([])
      loadMembers()
    })
    return () => {
      requestIdRef.current += 1
    }
  }, [loadMembers])

  useEffect(() => {
    return subscribeTeamDataChanged(() => {
      loadMembers()
    })
  }, [loadMembers])

  const changeRole = async (targetUserId, nextRole) => {
    if (isMutating) return
    setIsMutating(true)
    try {
      await updateTeamMemberRoleService(teamId, targetUserId, nextRole)
      notifyTeamDataChanged()
    } catch (err) {
      throw new Error(toFriendlyTeamError(err, 'Failed to update member role.'))
    } finally {
      setIsMutating(false)
    }
  }

  const removeMember = async (targetUserId) => {
    if (isMutating) return
    setIsMutating(true)
    try {
      await removeTeamMemberService(teamId, targetUserId)
      notifyTeamDataChanged()
    } catch (err) {
      throw new Error(toFriendlyTeamError(err, 'Failed to remove team member.'))
    } finally {
      setIsMutating(false)
    }
  }

  const leaveTeam = async () => {
    if (isMutating || !userId) return
    setIsMutating(true)
    try {
      await leaveTeamService(teamId, userId)
      notifyTeamDataChanged()
    } catch (err) {
      throw new Error(toFriendlyTeamError(err, 'Failed to leave team.'))
    } finally {
      setIsMutating(false)
    }
  }

  const ownerCount = members.filter((m) => m.role === 'owner').length

  return {
    members,
    ownerCount,
    isLoading,
    error,
    isMutating,
    refresh: loadMembers,
    changeRole,
    removeMember,
    leaveTeam,
  }
}
