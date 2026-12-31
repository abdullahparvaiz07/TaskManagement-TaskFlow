import { useCallback, useEffect, useRef, useState } from 'react'
import {
  createTeamInvitation,
  getTeamInvitations,
  revokeTeamInvitation,
  toFriendlyInvitationError,
} from '../services/invitationService'
import { subscribeTeamDataChanged } from '../utils/dataEvents'
import { canManageInvitations } from '../utils/teamPermissions'

export function useInvitations(teamId, actorRole) {
  const canManage = canManageInvitations(actorRole)
  const [invitations, setInvitations] = useState([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [isMutating, setIsMutating] = useState(false)
  const requestIdRef = useRef(0)

  const loadInvitations = useCallback(async () => {
    if (!teamId || !canManage) {
      requestIdRef.current += 1
      setInvitations([])
      setError(null)
      setIsLoading(false)
      return
    }

    const requestId = ++requestIdRef.current
    setIsLoading(true)
    setError(null)

    try {
      const list = await getTeamInvitations(teamId)
      if (requestIdRef.current !== requestId) return
      setInvitations(list)
    } catch (err) {
      if (requestIdRef.current !== requestId) return
      setError(toFriendlyInvitationError(err, 'Unable to load invitations.'))
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [teamId, canManage])

  useEffect(() => {
    Promise.resolve().then(() => {
      setInvitations([])
      loadInvitations()
    })
    return () => {
      requestIdRef.current += 1
    }
  }, [loadInvitations])

  useEffect(() => {
    return subscribeTeamDataChanged(() => {
      loadInvitations()
    })
  }, [loadInvitations])

  const sendInvitation = async ({ email, role, expiresInDays }) => {
    if (isMutating) return null
    setIsMutating(true)
    try {
      const res = await createTeamInvitation({ teamId, email, role, expiresInDays })
      await loadInvitations()
      return res
    } catch (err) {
      throw new Error(toFriendlyInvitationError(err, 'Failed to create invitation.'))
    } finally {
      setIsMutating(false)
    }
  }

  const revokeInvitation = async (invitationId) => {
    if (isMutating) return
    setIsMutating(true)
    try {
      await revokeTeamInvitation(invitationId)
      await loadInvitations()
    } catch (err) {
      throw new Error(toFriendlyInvitationError(err, 'Failed to revoke invitation.'))
    } finally {
      setIsMutating(false)
    }
  }

  return {
    invitations,
    canManage,
    isLoading,
    error,
    isMutating,
    refresh: loadInvitations,
    sendInvitation,
    revokeInvitation,
  }
}
