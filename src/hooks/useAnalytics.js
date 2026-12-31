import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './useAuth'
import { useWorkspace } from './useWorkspace'
import { fetchAnalyticsSnapshot } from '../services/analyticsService'
import {
  subscribePersonalDataChanged,
  subscribeTeamDataChanged,
} from '../utils/dataEvents'
import {
  deriveAnalyticsMetrics,
  deriveCreationVsCompletionTrend,
  derivePriorityDistribution,
  deriveProjectAnalytics,
  deriveScopeDistribution,
  deriveStatusDistribution,
  deriveTeamWorkload,
} from '../utils/taskStats'

const EMPTY_SNAPSHOT = {
  tasks: [],
  projects: [],
  teams: [],
  teamProfilesById: new Map(),
}

export function useAnalytics() {
  const { user, profile, isAuthenticated, isLoading: isAuthLoading, isRecoverySession } = useAuth()
  const { selectedWorkspaceId } = useWorkspace()
  const userId = user?.id || null
  const timeZone = profile?.timezone

  const [snapshot, setSnapshot] = useState(EMPTY_SNAPSHOT)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)

  const [workspaceFilter, setWorkspaceFilter] = useState(() => selectedWorkspaceId || 'all')
  const [projectFilter, setProjectFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [dateRange, setDateRange] = useState(30)

  const requestIdRef = useRef(0)

  useEffect(() => {
    Promise.resolve().then(() => {
      setWorkspaceFilter(selectedWorkspaceId || 'all')
      setProjectFilter('all')
      setAssigneeFilter('all')
    })
  }, [selectedWorkspaceId])

  const loadAnalytics = useCallback(async () => {
    if (isAuthLoading) return

    if (!isAuthenticated || isRecoverySession || !userId) {
      requestIdRef.current += 1
      setSnapshot(EMPTY_SNAPSHOT)
      setError(null)
      setIsLoading(false)
      return
    }

    const requestId = ++requestIdRef.current
    setIsLoading(true)
    setError(null)

    try {
      const next = await fetchAnalyticsSnapshot(userId)
      if (requestIdRef.current !== requestId) return
      setSnapshot(next)
    } catch (err) {
      if (requestIdRef.current !== requestId) return
      setError(err?.message || 'Failed to load analytics data.')
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [isAuthLoading, isAuthenticated, isRecoverySession, userId])

  useEffect(() => {
    Promise.resolve().then(() => {
      loadAnalytics()
    })
  }, [loadAnalytics])

  useEffect(() => {
    const unsubPersonal = subscribePersonalDataChanged(() => {
      loadAnalytics()
    })
    const unsubTeam = subscribeTeamDataChanged(() => {
      loadAnalytics()
    })
    return () => {
      unsubPersonal()
      unsubTeam()
    }
  }, [loadAnalytics])

  const workspaceTasks = useMemo(() => {
    if (workspaceFilter === 'all') return snapshot.tasks
    if (workspaceFilter === 'personal') {
      return snapshot.tasks.filter((task) => task.isPersonal)
    }
    if (workspaceFilter === 'team') {
      return snapshot.tasks.filter((task) => !task.isPersonal)
    }
    return snapshot.tasks.filter((task) => task.teamId === workspaceFilter)
  }, [snapshot.tasks, workspaceFilter])

  const workspaceProjects = useMemo(() => {
    if (workspaceFilter === 'all') return snapshot.projects
    if (workspaceFilter === 'personal') {
      return snapshot.projects.filter((project) => project.isPersonal)
    }
    if (workspaceFilter === 'team') {
      return snapshot.projects.filter((project) => !project.isPersonal)
    }
    return snapshot.projects.filter((project) => project.teamId === workspaceFilter)
  }, [snapshot.projects, workspaceFilter])

  const availableAssignees = useMemo(() => {
    const seen = new Map()
    workspaceTasks.forEach((task) => {
      const ids = Array.isArray(task.assigneeIds) ? task.assigneeIds : []
      ids.forEach((id) => {
        if (!id || seen.has(id)) return
        const profileEntry = snapshot.teamProfilesById.get(id)
        const name =
          id === userId
            ? profile?.full_name || profileEntry?.fullName || 'You'
            : profileEntry?.fullName || 'Team Member'
        seen.set(id, { id, fullName: name })
      })
    })
    return Array.from(seen.values()).sort((a, b) => a.fullName.localeCompare(b.fullName))
  }, [workspaceTasks, snapshot.teamProfilesById, userId, profile?.full_name])

  const filteredTasks = useMemo(() => {
    return workspaceTasks.filter((task) => {
      if (projectFilter !== 'all') {
        if (projectFilter === 'unassigned') {
          if (task.projectId) return false
        } else if (task.projectId !== projectFilter) {
          return false
        }
      }
      if (assigneeFilter !== 'all') {
        const ids = Array.isArray(task.assigneeIds) ? task.assigneeIds : []
        if (assigneeFilter === 'unassigned') {
          if (ids.length > 0) return false
        } else if (!ids.includes(assigneeFilter)) {
          return false
        }
      }
      return true
    })
  }, [workspaceTasks, projectFilter, assigneeFilter])

  const filteredProjects = useMemo(() => {
    if (projectFilter === 'all') return workspaceProjects
    if (projectFilter === 'unassigned') return []
    return workspaceProjects.filter((project) => project.id === projectFilter)
  }, [workspaceProjects, projectFilter])

  const metrics = useMemo(
    () =>
      deriveAnalyticsMetrics(filteredTasks, {
        userId,
        rangeDays: dateRange,
        timeZone,
      }),
    [filteredTasks, userId, dateRange, timeZone],
  )

  const trend = useMemo(
    () => deriveCreationVsCompletionTrend(filteredTasks, dateRange, timeZone),
    [filteredTasks, dateRange, timeZone],
  )

  const statusDistribution = useMemo(
    () => deriveStatusDistribution(filteredTasks),
    [filteredTasks],
  )

  const priorityDistribution = useMemo(
    () => derivePriorityDistribution(filteredTasks),
    [filteredTasks],
  )

  const scopeDistribution = useMemo(
    () => deriveScopeDistribution(filteredTasks),
    [filteredTasks],
  )

  const currentUserSummary = useMemo(() => {
    const name = profile?.full_name || user?.email?.split('@')[0] || 'You'
    const initials = name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || '')
      .join('') || 'TF'
    return {
      id: userId,
      name,
      initials,
      avatarColor: profile?.avatar_color || '#6366F1',
    }
  }, [userId, profile?.full_name, profile?.avatar_color, user?.email])

  const workload = useMemo(
    () =>
      deriveTeamWorkload(
        filteredTasks,
        snapshot.teamProfilesById,
        currentUserSummary,
      ),
    [filteredTasks, snapshot.teamProfilesById, currentUserSummary],
  )

  const projectAnalytics = useMemo(
    () => deriveProjectAnalytics(filteredProjects, filteredTasks, timeZone),
    [filteredProjects, filteredTasks, timeZone],
  )

  return {
    isLoading,
    error,
    refresh: loadAnalytics,
    teams: snapshot.teams,
    workspaceProjects,
    availableAssignees,
    workspaceFilter,
    setWorkspaceFilter: (next) => {
      setWorkspaceFilter(next)
      setProjectFilter('all')
      setAssigneeFilter('all')
    },
    projectFilter,
    setProjectFilter,
    assigneeFilter,
    setAssigneeFilter,
    dateRange,
    setDateRange,
    filteredTasks,
    metrics,
    trend,
    statusDistribution,
    priorityDistribution,
    scopeDistribution,
    workload,
    projectAnalytics,
  }
}
