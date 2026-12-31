import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { isSessionExpiredError } from '../services/dashboardService'
import { fetchAccessibleProjects } from '../services/projectService'
import {
  getTasksInDateRange,
  getUndatedTasks,
  toFriendlyTaskError,
  updatePersonalTask,
  updateTeamTask,
} from '../services/taskService'
import {
  notifyPersonalDataChanged,
  notifyTeamDataChanged,
  subscribePersonalDataChanged,
  subscribeTeamDataChanged,
} from '../utils/dataEvents'
import { getMonthCalendarGrid, getTodayInTimezone } from '../utils/dateUtils'
import { canEditFullTeamTask } from '../utils/teamPermissions'
import { useAuth } from './useAuth'
import { useWorkspace } from './useWorkspace'

export function useCalendarTasks(viewYear, viewMonth) {
  const { user, profile, isAuthenticated, isLoading: isAuthLoading, isRecoverySession } = useAuth()
  const { teams, activeWorkspaceId } = useWorkspace()
  const userId = user?.id || null
  const timeZone = profile?.timezone

  const grid = useMemo(() => getMonthCalendarGrid(viewYear, viewMonth), [viewYear, viewMonth])
  const startDate = grid[0]?.iso
  const endDate = grid[grid.length - 1]?.iso

  const [tasks, setTasks] = useState([])
  const [undatedTasks, setUndatedTasks] = useState([])
  const [projects, setProjects] = useState([])
  const [pendingTaskIds, setPendingTaskIds] = useState(() => new Set())
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isAuthError, setIsAuthError] = useState(false)

  const requestIdRef = useRef(0)
  const skipSelfEventCountRef = useRef(0)

  const teamMap = useMemo(() => new Map(teams.map((t) => [t.id, t])), [teams])
  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p])), [projects])

  const loadCalendar = useCallback(async () => {
    if (isAuthLoading) return
    if (!isAuthenticated || isRecoverySession || !userId || !startDate || !endDate) {
      requestIdRef.current += 1
      setTasks([])
      setUndatedTasks([])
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
      const [rangeTasks, noDateTasks, projectsRes] = await Promise.all([
        getTasksInDateRange({
          startDate,
          endDate,
          workspaceFilter: activeWorkspaceId,
        }),
        getUndatedTasks({ workspaceFilter: activeWorkspaceId, limit: 30 }),
        fetchAccessibleProjects(),
      ])

      if (requestIdRef.current !== requestId) return

      setTasks(rangeTasks)
      setUndatedTasks(noDateTasks)
      setProjects(projectsRes)
    } catch (err) {
      if (requestIdRef.current !== requestId) return
      const expired = isSessionExpiredError(err)
      setIsAuthError(expired)
      setError(
        expired
          ? 'Your session has expired. Please sign in again.'
          : toFriendlyTaskError(err, 'Unable to load calendar tasks.')
      )
    } finally {
      if (requestIdRef.current === requestId) {
        setIsLoading(false)
      }
    }
  }, [isAuthLoading, isAuthenticated, isRecoverySession, userId, startDate, endDate, activeWorkspaceId])

  useEffect(() => {
    Promise.resolve().then(() => {
      loadCalendar()
    })
    return () => {
      requestIdRef.current += 1
    }
  }, [loadCalendar])

  useEffect(() => {
    Promise.resolve().then(() => {
      setTasks([])
      setUndatedTasks([])
      setPendingTaskIds(new Set())
    })
  }, [userId])

  useEffect(() => {
    const handleEvent = () => {
      if (skipSelfEventCountRef.current > 0) {
        skipSelfEventCountRef.current -= 1
        return
      }
      loadCalendar()
    }
    const unsubP = subscribePersonalDataChanged(handleEvent)
    const unsubT = subscribeTeamDataChanged(handleEvent)
    return () => {
      unsubP()
      unsubT()
    }
  }, [loadCalendar])

  const canRescheduleTask = useCallback(
    (task) => {
      if (!task || !userId) return false
      if (task.isPersonal) return task.ownerId === userId
      const role = teamMap.get(task.teamId)?.role
      return canEditFullTeamTask(role, task.ownerId, userId)
    },
    [userId, teamMap]
  )

  const rescheduleTask = useCallback(
    async (taskId, nextDueDate) => {
      const target = tasks.find((t) => t.id === taskId) || undatedTasks.find((t) => t.id === taskId)
      if (!target || !userId) return
      if (!canRescheduleTask(target)) {
        throw new Error('You do not have permission to change this task due date.')
      }
      if (target.dueDate === nextDueDate || pendingTaskIds.has(taskId)) return

      const previousTasks = tasks
      const previousUndated = undatedTasks

      setPendingTaskIds((prev) => {
        const next = new Set(prev)
        next.add(taskId)
        return next
      })

      // Optimistic update
      if (target.dueDate === null) {
        setUndatedTasks((prev) => prev.filter((t) => t.id !== taskId))
        setTasks((prev) => [...prev, { ...target, dueDate: nextDueDate }])
      } else {
        setTasks((prev) =>
          prev.map((t) => (t.id === taskId ? { ...t, dueDate: nextDueDate } : t))
        )
      }

      try {
        const updated = target.isPersonal
          ? await updatePersonalTask(userId, taskId, { dueDate: nextDueDate })
          : await updateTeamTask(taskId, { dueDate: nextDueDate })

        setTasks((prev) => prev.map((t) => (t.id === taskId ? updated : t)))

        skipSelfEventCountRef.current += 1
        if (target.isPersonal) {
          notifyPersonalDataChanged()
        } else {
          notifyTeamDataChanged()
        }
      } catch (err) {
        setTasks(previousTasks)
        setUndatedTasks(previousUndated)
        loadCalendar()
        throw new Error(toFriendlyTaskError(err, 'Unable to reschedule task.'))
      } finally {
        setPendingTaskIds((prev) => {
          const next = new Set(prev)
          next.delete(taskId)
          return next
        })
      }
    },
    [tasks, undatedTasks, userId, canRescheduleTask, pendingTaskIds, loadCalendar]
  )

  const tasksByDate = useMemo(() => {
    const map = {}
    for (const task of tasks) {
      if (!task.dueDate) continue
      if (!map[task.dueDate]) map[task.dueDate] = []
      map[task.dueDate].push(task)
    }
    return map
  }, [tasks])

  const todayIso = getTodayInTimezone(timeZone)

  return {
    grid,
    tasks,
    tasksByDate,
    undatedTasks,
    todayIso,
    projects,
    projectMap,
    teams,
    teamMap,
    pendingTaskIds,
    canRescheduleTask,
    rescheduleTask,
    isLoading: isAuthLoading || isLoading,
    error,
    isAuthError,
    refresh: loadCalendar,
  }
}
