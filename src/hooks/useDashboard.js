import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './useAuth'
import { fetchDashboardSnapshot, isSessionExpiredError } from '../services/dashboardService'
import { subscribePersonalDataChanged, subscribeTeamDataChanged } from '../utils/dataEvents'
import { getTodayInTimezone } from '../utils/dateUtils'
import {
  deriveCompletionTrend,
  derivePriorityDistribution,
  deriveScopeDistribution,
  deriveStatusDistribution,
  deriveTaskStats,
} from '../utils/taskStats'

const EMPTY_SNAPSHOT = {
  tasks: [],
  projects: [],
  teams: [],
  activities: [],
  teamProfilesById: new Map(),
}

export function useDashboard() {
  const { user, profile, isAuthenticated, isLoading: isAuthLoading, isRecoverySession } = useAuth()
  const userId = user?.id || null
  const timeZone = profile?.timezone

  const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isAuthError, setIsAuthError] = useState(false)
  const [workspaceFilter, setWorkspaceFilter] = useState('all')
  const [dateRange, setDateRange] = useState(7)
  const [lastRefreshedAt, setLastRefreshedAt] = useState(null)

  const requestIdRef = useRef(0)

  const loadDashboard = useCallback(
    async ({ resetBeforeFetch = false } = {}) => {
      if (isAuthLoading) return

      if (!isAuthenticated || isRecoverySession || !userId) {
        requestIdRef.current += 1
        setSnapshot(EMPTY_SNAPSHOT)
        setError(null)
        setIsAuthError(false)
        setIsLoading(false)
        return
      }

      const requestId = ++requestIdRef.current
      if (resetBeforeFetch) {
        setSnapshot(EMPTY_SNAPSHOT)
        setWorkspaceFilter('all')
        setLastRefreshedAt(null)
      }
      setIsLoading(true)
      setError(null)
      setIsAuthError(false)

      try {
        const next = await fetchDashboardSnapshot(userId)
        if (requestIdRef.current !== requestId) return

        setSnapshot(next)
        setLastRefreshedAt(new Date())
      } catch (err) {
        if (requestIdRef.current !== requestId) return
        const expired = isSessionExpiredError(err)
        setIsAuthError(expired)
        setError(
          expired
            ? 'Your session has expired. Please sign in again to load your dashboard.'
            : err?.message || 'Unable to load dashboard data. Please try again.'
        )
      } finally {
        if (requestIdRef.current === requestId) {
          setIsLoading(false)
        }
      }
    },
    [isAuthLoading, isAuthenticated, isRecoverySession, userId]
  )

  useEffect(() => {
    Promise.resolve().then(() => {
      loadDashboard({ resetBeforeFetch: true })
    })

    return () => {
      requestIdRef.current += 1
    }
  }, [userId, loadDashboard])

  useEffect(() => {
    const unsubPersonal = subscribePersonalDataChanged(() => {
      loadDashboard({ resetBeforeFetch: false })
    })
    const unsubTeam = subscribeTeamDataChanged(() => {
      loadDashboard({ resetBeforeFetch: false })
    })
    return () => {
      unsubPersonal()
      unsubTeam()
    }
  }, [loadDashboard])

  const effectiveWorkspaceFilter = useMemo(() => {
    if (
      workspaceFilter === 'all' ||
      workspaceFilter === 'personal' ||
      workspaceFilter === 'teams'
    ) {
      return workspaceFilter
    }
    const teamExists = snapshot.teams.some((t) => t.id === workspaceFilter)
    return teamExists ? workspaceFilter : 'all'
  }, [workspaceFilter, snapshot.teams])

  const filteredTasks = useMemo(() => {
    if (effectiveWorkspaceFilter === 'all') return snapshot.tasks
    if (effectiveWorkspaceFilter === 'personal') {
      return snapshot.tasks.filter((t) => t.isPersonal)
    }
    if (effectiveWorkspaceFilter === 'teams') {
      return snapshot.tasks.filter((t) => !t.isPersonal)
    }
    return snapshot.tasks.filter((t) => !t.isPersonal && t.teamId === effectiveWorkspaceFilter)
  }, [snapshot.tasks, effectiveWorkspaceFilter])

  const filteredProjects = useMemo(() => {
    if (effectiveWorkspaceFilter === 'all') return snapshot.projects
    if (effectiveWorkspaceFilter === 'personal') {
      return snapshot.projects.filter((p) => p.isPersonal)
    }
    if (effectiveWorkspaceFilter === 'teams') {
      return snapshot.projects.filter((p) => !p.isPersonal)
    }
    return snapshot.projects.filter((p) => !p.isPersonal && p.teamId === effectiveWorkspaceFilter)
  }, [snapshot.projects, effectiveWorkspaceFilter])

  const filteredActivities = useMemo(() => {
    if (effectiveWorkspaceFilter === 'all') return snapshot.activities
    if (effectiveWorkspaceFilter === 'personal') {
      return snapshot.activities.filter((a) => a.teamId === null)
    }
    if (effectiveWorkspaceFilter === 'teams') {
      return snapshot.activities.filter((a) => a.teamId !== null)
    }
    return snapshot.activities.filter((a) => a.teamId === effectiveWorkspaceFilter)
  }, [snapshot.activities, effectiveWorkspaceFilter])

  const stats = useMemo(
    () => deriveTaskStats(filteredTasks, { userId, timeZone }),
    [filteredTasks, userId, timeZone]
  )

  const completionTrend = useMemo(
    () => deriveCompletionTrend(filteredTasks, dateRange, timeZone),
    [filteredTasks, dateRange, timeZone]
  )

  const statusData = useMemo(() => deriveStatusDistribution(filteredTasks), [filteredTasks])
  const priorityData = useMemo(() => derivePriorityDistribution(filteredTasks), [filteredTasks])
  const scopeData = useMemo(() => deriveScopeDistribution(filteredTasks), [filteredTasks])

  const upcomingDeadlines = useMemo(() => {
    const todayIso = getTodayInTimezone(timeZone)
    return filteredTasks
      .filter((t) => t.status !== 'completed' && Boolean(t.dueDate) && t.dueDate >= todayIso)
      .slice()
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
      .slice(0, 6)
  }, [filteredTasks, timeZone])

  return {
    tasks: filteredTasks,
    projects: filteredProjects,
    teams: snapshot.teams,
    activities: filteredActivities.slice(0, 8),
    teamProfilesById: snapshot.teamProfilesById,
    stats,
    completionTrend,
    statusData,
    priorityData,
    scopeData,
    upcomingDeadlines,
    workspaceFilter: effectiveWorkspaceFilter,
    setWorkspaceFilter,
    dateRange,
    setDateRange,
    isLoading: isAuthLoading || isLoading,
    error,
    isAuthError,
    lastRefreshedAt,
    refresh: () => loadDashboard({ resetBeforeFetch: false }),
  }
}
