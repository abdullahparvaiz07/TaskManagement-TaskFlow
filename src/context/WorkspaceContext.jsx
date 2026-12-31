import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../hooks/useAuth'
import { getMyTeams } from '../services/teamService'
import { subscribeTeamDataChanged } from '../utils/dataEvents'
import { WorkspaceContext } from './workspaceContextObject'

export function WorkspaceProvider({ children }) {
  const { user, isAuthenticated, isSystemAdmin, isLoading: isAuthLoading, isRecoverySession } = useAuth()
  const userId = user?.id || null

  const [teams, setTeams] = useState([])
  const [selectedWorkspaceId, setSelectedWorkspaceId] = useState('all') // 'all' | 'personal' | <teamId>
  const [isLoading, setIsLoading] = useState(false)
  const requestIdRef = useRef(0)

  const refreshTeams = useCallback(async () => {
    if (isAuthLoading) return
    if (!isAuthenticated || isRecoverySession || !userId) {
      requestIdRef.current += 1
      setTeams([])
      setSelectedWorkspaceId('all')
      setIsLoading(false)
      return
    }

    const requestId = ++requestIdRef.current
    setIsLoading(true)
    try {
      const list = await getMyTeams(userId, { isSystemAdmin })
      if (requestIdRef.current !== requestId) return
      setTeams(list)
    } catch {
      if (requestIdRef.current !== requestId) return
      setTeams([])
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [isAuthLoading, isAuthenticated, isRecoverySession, isSystemAdmin, userId])

  useEffect(() => {
    Promise.resolve().then(() => {
      setTeams([])
      setSelectedWorkspaceId('all')
      refreshTeams()
    })
    return () => {
      requestIdRef.current += 1
    }
  }, [userId, refreshTeams])

  useEffect(() => {
    return subscribeTeamDataChanged(() => {
      refreshTeams()
    })
  }, [refreshTeams])

  // Auto-clear invalid team selection if user leaves or is removed from a team
  const activeWorkspaceId = useMemo(() => {
    if (selectedWorkspaceId === 'all' || selectedWorkspaceId === 'personal') {
      return selectedWorkspaceId
    }
    const stillMember = teams.some((t) => t.id === selectedWorkspaceId)
    return stillMember ? selectedWorkspaceId : 'all'
  }, [selectedWorkspaceId, teams])

  const activeTeam = useMemo(
    () => teams.find((t) => t.id === activeWorkspaceId) || null,
    [teams, activeWorkspaceId]
  )

  const activeWorkspaceName = useMemo(() => {
    if (activeWorkspaceId === 'all') return 'All Workspaces'
    if (activeWorkspaceId === 'personal') return 'Personal Workspace'
    return activeTeam?.name || 'All Workspaces'
  }, [activeWorkspaceId, activeTeam])

  return (
    <WorkspaceContext.Provider
      value={{
        teams,
        activeWorkspaceId,
        setActiveWorkspaceId: setSelectedWorkspaceId,
        activeTeam,
        activeWorkspaceName,
        isLoading,
        refreshTeams,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  )
}
