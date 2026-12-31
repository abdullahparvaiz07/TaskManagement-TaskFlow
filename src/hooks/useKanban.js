import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isSessionExpiredError } from '../services/dashboardService'
import { fetchAccessibleProjects } from '../services/projectService'
import {
  fetchAccessibleTasks,
  toFriendlyTaskError,
  updatePersonalTask,
  updateTeamTask,
} from '../services/taskService'
import { fetchTeamProfilesMap } from '../services/teamService'
import {
  notifyPersonalDataChanged,
  notifyTeamDataChanged,
  subscribePersonalDataChanged,
  subscribeTeamDataChanged,
} from '../utils/dataEvents'
import { getTodayInTimezone, isOverdue, isToday, isUpcoming } from '../utils/dateUtils'
import { canUpdateTeamTaskStatus } from '../utils/teamPermissions'
import { useAuth } from './useAuth'
import { useWorkspace } from './useWorkspace'

const PRIORITY_WEIGHT = { urgent: 4, high: 3, medium: 2, low: 1 }

export function useKanban() {
  const { user, profile, isAuthenticated, isLoading: isAuthLoading, isRecoverySession } = useAuth()
  const { teams, activeWorkspaceId, setActiveWorkspaceId } = useWorkspace()
  const userId = user?.id || null
  const timeZone = profile?.timezone

  const [allTasks, setAllTasks] = useState([])
  const [projects, setProjects] = useState([])
  const [teamProfilesById, setTeamProfilesById] = useState(() => new Map())
  const [pendingTaskIds, setPendingTaskIds] = useState(() => new Set())

  const [searchInput, setSearchInput] = useState('')
  const [projectFilter, setProjectFilter] = useState('all')
  const [assigneeFilter, setAssigneeFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [dueFilter, setDueFilter] = useState('all')
  const [sortBy, setSortBy] = useState('kanban_order')

  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isAuthError, setIsAuthError] = useState(false)

  const requestIdRef = useRef(0)
  const skipSelfEventCountRef = useRef(0)

  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams])
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])

  const loadBoard = useCallback(async () => {
    if (isAuthLoading) return
    if (!isAuthenticated || isRecoverySession || !userId) {
      requestIdRef.current += 1
      setAllTasks([])
      setProjects([])
      setTeamProfilesById(new Map())
      setPendingTaskIds(new Set())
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
      const teamIds = teams.map((t) => t.id)
      const [tasksRes, projectsRes, profilesMap] = await Promise.all([
        fetchAccessibleTasks(),
        fetchAccessibleProjects(),
        fetchTeamProfilesMap(teamIds),
      ])

      if (requestIdRef.current !== requestId) return

      setAllTasks(tasksRes)
      setProjects(projectsRes)
      setTeamProfilesById(profilesMap)
    } catch (err) {
      if (requestIdRef.current !== requestId) return
      const expired = isSessionExpiredError(err)
      setIsAuthError(expired)
      setError(
        expired
          ? 'Your session has expired. Please sign in again.'
          : toFriendlyTaskError(err, 'Unable to load Kanban board.')
      )
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [isAuthLoading, isAuthenticated, isRecoverySession, userId, teams])

  useEffect(() => {
    Promise.resolve().then(() => {
      setAllTasks([])
      setPendingTaskIds(new Set())
      loadBoard()
    })
    return () => {
      requestIdRef.current += 1
    }
  }, [userId, loadBoard])

  useEffect(() => {
    const handleEvent = () => {
      if (skipSelfEventCountRef.current > 0) {
        skipSelfEventCountRef.current -= 1
        return
      }
      loadBoard()
    }
    const unsubP = subscribePersonalDataChanged(handleEvent)
    const unsubT = subscribeTeamDataChanged(handleEvent)
    return () => {
      unsubP()
      unsubT()
    }
  }, [loadBoard])

  const canMoveTask = useCallback(
    (task) => {
      if (!task || !userId) return false
      if (task.isPersonal) return task.ownerId === userId
      const role = teamMap.get(task.teamId)?.role
      return canUpdateTeamTaskStatus(role, task, userId)
    },
    [userId, teamMap]
  )

  const moveTask = useCallback(
    async (taskId, targetStatus, nextOrder = null) => {
      const target = allTasks.find((t) => t.id === taskId)
      if (!target || !userId) return
      if (!canMoveTask(target)) {
        throw new Error('You do not have permission to move this task.')
      }
      if (pendingTaskIds.has(taskId)) return

      const resolvedOrder = typeof nextOrder === 'number' ? Math.max(0, nextOrder) : target.kanbanOrder
      if (target.status === targetStatus && target.kanbanOrder === resolvedOrder) return

      const previousTasks = allTasks

      setPendingTaskIds((prev) => {
        const next = new Set(prev)
        next.add(taskId)
        return next
      })

      // Optimistic update
      setAllTasks((prev) =>
        prev.map((t) =>
          t.id === taskId ? { ...t, status: targetStatus, kanbanOrder: resolvedOrder } : t
        )
      )

      try {
        const updates = { status: targetStatus }
        if (typeof nextOrder === 'number') {
          updates.kanbanOrder = resolvedOrder
        }

        const updatedRow = target.isPersonal
          ? await updatePersonalTask(userId, taskId, updates)
          : await updateTeamTask(taskId, updates)

        setAllTasks((prev) => prev.map((t) => (t.id === taskId ? updatedRow : t)))

        skipSelfEventCountRef.current += 1
        if (target.isPersonal) {
          notifyPersonalDataChanged()
        } else {
          notifyTeamDataChanged()
        }
      } catch (err) {
        // Rollback optimistic update on failure
        setAllTasks(previousTasks)
        loadBoard()
        throw new Error(toFriendlyTaskError(err, 'Unable to update task status.'))
      } finally {
        setPendingTaskIds((prev) => {
          const next = new Set(prev)
          next.delete(taskId)
          return next
        })
      }
    },
    [allTasks, userId, canMoveTask, pendingTaskIds, loadBoard]
  )

  const scopedProjects = useMemo(() => {
    if (activeWorkspaceId === 'all') return projects
    if (activeWorkspaceId === 'personal') return projects.filter((p) => p.isPersonal)
    return projects.filter((p) => !p.isPersonal && p.teamId === activeWorkspaceId)
  }, [projects, activeWorkspaceId])

  const filteredTasks = useMemo(() => {
    const todayIso = getTodayInTimezone(timeZone)
    const query = searchInput.trim().toLowerCase()

    return allTasks
      .filter((task) => {
        if (activeWorkspaceId === 'personal' && !task.isPersonal) return false
        if (
          activeWorkspaceId !== 'all' &&
          activeWorkspaceId !== 'personal' &&
          (task.isPersonal || task.teamId !== activeWorkspaceId)
        ) {
          return false
        }
        if (query && !task.title.toLowerCase().includes(query)) return false
        if (projectFilter === 'none' && task.projectId) return false
        if (projectFilter !== 'all' && projectFilter !== 'none' && task.projectId !== projectFilter) {
          return false
        }
        if (assigneeFilter === 'assigned_to_me' && !task.assigneeIds?.includes(userId)) {
          return false
        }
        if (assigneeFilter === 'unassigned' && (task.assigneeIds?.length || 0) > 0) {
          return false
        }
        if (priorityFilter !== 'all' && task.priority !== priorityFilter) return false
        if (dueFilter === 'overdue' && !isOverdue(task.dueDate, task.status, todayIso)) return false
        if (dueFilter === 'today' && !isToday(task.dueDate, todayIso)) return false
        if (dueFilter === 'upcoming' && !isUpcoming(task.dueDate, task.status, todayIso)) return false
        if (dueFilter === 'no_due_date' && task.dueDate) return false
        return true
      })
      .slice()
      .sort((a, b) => {
        if (sortBy === 'priority') {
          return (PRIORITY_WEIGHT[b.priority] || 0) - (PRIORITY_WEIGHT[a.priority] || 0)
        }
        if (sortBy === 'due_date') {
          return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31')
        }
        if (sortBy === 'newest') {
          return (b.createdAt || '').localeCompare(a.createdAt || '')
        }
        if (sortBy === 'oldest') {
          return (a.createdAt || '').localeCompare(b.createdAt || '')
        }
        if (sortBy === 'updated') {
          return (b.updatedAt || '').localeCompare(a.updatedAt || '')
        }
        // Default: kanban_order ascending, then newest first
        if (a.kanbanOrder !== b.kanbanOrder) {
          return a.kanbanOrder - b.kanbanOrder
        }
        return (b.createdAt || '').localeCompare(a.createdAt || '')
      })
  }, [
    allTasks,
    activeWorkspaceId,
    searchInput,
    projectFilter,
    assigneeFilter,
    priorityFilter,
    dueFilter,
    sortBy,
    timeZone,
    userId,
  ])

  const columns = useMemo(
    () => ({
      todo: filteredTasks.filter((t) => t.status === 'todo'),
      in_progress: filteredTasks.filter((t) => t.status === 'in_progress'),
      completed: filteredTasks.filter((t) => t.status === 'completed'),
    }),
    [filteredTasks]
  )

  const resetFilters = useCallback(() => {
    setSearchInput('')
    setProjectFilter('all')
    setAssigneeFilter('all')
    setPriorityFilter('all')
    setDueFilter('all')
    setSortBy('kanban_order')
  }, [])

  return {
    tasks: filteredTasks,
    columns,
    projects: scopedProjects,
    projectMap,
    teams,
    teamMap,
    teamProfilesById,
    pendingTaskIds,
    activeWorkspaceId,
    setActiveWorkspaceId,
    searchInput,
    setSearchInput,
    projectFilter,
    setProjectFilter,
    assigneeFilter,
    setAssigneeFilter,
    priorityFilter,
    setPriorityFilter,
    dueFilter,
    setDueFilter,
    sortBy,
    setSortBy,
    resetFilters,
    canMoveTask,
    moveTask,
    isLoading: isAuthLoading || isLoading,
    error,
    isAuthError,
    refresh: loadBoard,
  }
}
