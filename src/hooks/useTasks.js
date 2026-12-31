import { useCallback, useEffect, useRef, useState } from 'react'
import { isSessionExpiredError } from '../services/dashboardService'
import { getPersonalTasks, toFriendlyTaskError } from '../services/taskService'
import { subscribePersonalDataChanged } from '../utils/dataEvents'
import { useAuth } from './useAuth'

const EMPTY_RESULT = {
  tasks: [],
  totalCount: 0,
  page: 1,
  pageSize: 20,
  totalPages: 1,
}

export function useTasks({ pageSize = 20 } = {}) {
  const { user, profile, isAuthenticated, isLoading: isAuthLoading, isRecoverySession } = useAuth()
  const userId = user?.id || null
  const timeZone = profile?.timezone

  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('all')
  const [priorityFilter, setPriorityFilter] = useState('all')
  const [dueFilter, setDueFilter] = useState('all')
  const [projectFilter, setProjectFilter] = useState('all')
  const [sortBy, setSortBy] = useState('newest')
  const [page, setPage] = useState(1)

  const [result, setResult] = useState(EMPTY_RESULT)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState(null)
  const [isAuthError, setIsAuthError] = useState(false)

  const requestIdRef = useRef(0)

  // Debounce search input (300ms) and reset page to 1
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput)
      setPage(1)
    }, 300)
    return () => window.clearTimeout(timer)
  }, [searchInput])

  const loadTasks = useCallback(
    async ({ resetBeforeFetch = false } = {}) => {
      if (isAuthLoading) return

      if (!isAuthenticated || isRecoverySession || !userId) {
        requestIdRef.current += 1
        setResult(EMPTY_RESULT)
        setError(null)
        setIsAuthError(false)
        setIsLoading(false)
        return
      }

      const requestId = ++requestIdRef.current
      if (resetBeforeFetch) {
        setResult(EMPTY_RESULT)
      }
      setIsLoading(true)
      setError(null)
      setIsAuthError(false)

      try {
        const next = await getPersonalTasks({
          userId,
          search: debouncedSearch,
          status: statusFilter,
          priority: priorityFilter,
          dueFilter,
          projectId: projectFilter,
          sortBy,
          page,
          pageSize,
          timeZone,
        })

        if (requestIdRef.current !== requestId) return

        // Clamp page if items were deleted on the final page
        if (page > next.totalPages && next.totalCount > 0) {
          setPage(next.totalPages)
          return
        }

        setResult(next)
      } catch (err) {
        if (requestIdRef.current !== requestId) return
        const expired = isSessionExpiredError(err)
        setIsAuthError(expired)
        setError(
          expired
            ? 'Your session has expired. Please sign in again.'
            : toFriendlyTaskError(err, 'Unable to load your personal tasks.')
        )
      } finally {
        if (requestIdRef.current === requestId) {
          setIsLoading(false)
        }
      }
    },
    [
      isAuthLoading,
      isAuthenticated,
      isRecoverySession,
      userId,
      debouncedSearch,
      statusFilter,
      priorityFilter,
      dueFilter,
      projectFilter,
      sortBy,
      page,
      pageSize,
      timeZone,
    ]
  )

  useEffect(() => {
    Promise.resolve().then(() => {
      loadTasks({ resetBeforeFetch: false })
    })
    return () => {
      requestIdRef.current += 1
    }
  }, [loadTasks])

  // Clear immediately when switching accounts or signing out
  useEffect(() => {
    Promise.resolve().then(() => {
      setResult(EMPTY_RESULT)
      setPage(1)
    })
  }, [userId])

  // Refresh automatically when personal tasks or projects change elsewhere (e.g. Topbar)
  useEffect(() => {
    return subscribePersonalDataChanged(() => {
      loadTasks({ resetBeforeFetch: false })
    })
  }, [loadTasks])

  const resetFilters = useCallback(() => {
    setSearchInput('')
    setDebouncedSearch('')
    setStatusFilter('all')
    setPriorityFilter('all')
    setDueFilter('all')
    setProjectFilter('all')
    setSortBy('newest')
    setPage(1)
  }, [])

  return {
    tasks: result.tasks,
    totalCount: result.totalCount,
    page: result.page,
    pageSize: result.pageSize,
    totalPages: result.totalPages,
    setPage,
    searchInput,
    setSearchInput,
    statusFilter,
    setStatusFilter: (val) => {
      setStatusFilter(val)
      setPage(1)
    },
    priorityFilter,
    setPriorityFilter: (val) => {
      setPriorityFilter(val)
      setPage(1)
    },
    dueFilter,
    setDueFilter: (val) => {
      setDueFilter(val)
      setPage(1)
    },
    projectFilter,
    setProjectFilter: (val) => {
      setProjectFilter(val)
      setPage(1)
    },
    sortBy,
    setSortBy: (val) => {
      setSortBy(val)
      setPage(1)
    },
    resetFilters,
    isLoading: isAuthLoading || isLoading,
    error,
    isAuthError,
    refresh: () => loadTasks({ resetBeforeFetch: false }),
  }
}
