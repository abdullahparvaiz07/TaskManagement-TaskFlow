import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  Check,
  CheckCheck,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  MessageSquare,
  RefreshCw,
  RotateCcw,
  UserPlus,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  Select,
  Skeleton,
  Tabs,
} from '../../components/common'
import { PersonalTaskDetailsModal } from '../../features/tasks/PersonalTaskDetailsModal'
import { TeamTaskDetailsModal } from '../../features/tasks/TeamTaskDetailsModal'
import { useAuth } from '../../hooks/useAuth'
import { useNotifications } from '../../hooks/useNotifications'
import { useWorkspace } from '../../hooks/useWorkspace'
import { fetchAccessibleTasks } from '../../services/taskService'
import {
  getNotifications,
  resolveNotificationTask,
  toFriendlyNotificationError,
} from '../../services/notificationService'
import {
  subscribeNotificationsChanged,
  subscribePersonalDataChanged,
  subscribeTeamDataChanged,
} from '../../utils/dataEvents'
import { formatRelativeTimestamp, formatShortDate } from '../../utils/dateUtils'
import { deriveDeadlineReminders } from '../../utils/taskStats'

const PAGE_SIZE = 15

const TYPE_OPTIONS = [
  { value: 'all', label: 'All types' },
  { value: 'assignment', label: 'Assignments' },
  { value: 'comment', label: 'Comments' },
  { value: 'team', label: 'Team updates' },
  { value: 'system', label: 'System' },
]

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function getNotificationIcon(type) {
  switch (type) {
    case 'assignment':
      return <UserPlus className="h-4 w-4 text-primary-500" />
    case 'comment':
    case 'mention':
      return <MessageSquare className="h-4 w-4 text-violet-500" />
    case 'team':
      return <Users className="h-4 w-4 text-emerald-500" />
    default:
      return <Bell className="h-4 w-4 text-[var(--text-secondary)]" />
  }
}

export default function NotificationsPage() {
  const { user, profile } = useAuth()
  const userId = user?.id ?? null
  const timeZone = profile?.timezone
  const { teams } = useWorkspace()
  const [searchParams, setSearchParams] = useSearchParams()

  const {
    unreadCount,
    realtimeStatus,
    refresh: refreshGlobalNotifications,
    markAsRead,
    markAsUnread,
    markAllAsRead,
  } = useNotifications()

  const [activeTab, setActiveTab] = useState('all')
  const [typeFilter, setTypeFilter] = useState('all')
  const [page, setPage] = useState(1)

  const [items, setItems] = useState([])
  const [totalCount, setTotalCount] = useState(0)
  const [totalPages, setTotalPages] = useState(1)
  const [isLoadingList, setIsLoadingList] = useState(true)
  const [listError, setListError] = useState(null)

  const [reminders, setReminders] = useState({
    overdue: [],
    dueToday: [],
    dueTomorrow: [],
    upcoming: [],
    totalAlerts: 0,
  })
  const [isLoadingReminders, setIsLoadingReminders] = useState(true)

  const [selectedTask, setSelectedTask] = useState(null)
  const [isResolvingTask, setIsResolvingTask] = useState(false)

  const listSeqRef = useRef(0)

  const teamLookup = useMemo(() => {
    const map = new Map()
    teams.forEach((team) => {
      map.set(team.id, team)
    })
    return map
  }, [teams])

  const loadNotificationsPage = useCallback(async () => {
    if (!userId) return
    const seq = ++listSeqRef.current
    setIsLoadingList(true)
    setListError(null)
    try {
      const result = await getNotifications({
        userId,
        unreadOnly: activeTab === 'unread',
        typeFilter,
        page,
        pageSize: PAGE_SIZE,
      })
      if (listSeqRef.current !== seq) return
      setItems(result.notifications)
      setTotalCount(result.totalCount)
      setTotalPages(result.totalPages)
    } catch (err) {
      if (listSeqRef.current !== seq) return
      setListError(toFriendlyNotificationError(err, 'Unable to load notifications.'))
    } finally {
      if (listSeqRef.current === seq) {
        setIsLoadingList(false)
      }
    }
  }, [userId, activeTab, typeFilter, page])

  const loadDeadlineReminders = useCallback(async () => {
    if (!userId) return
    setIsLoadingReminders(true)
    try {
      const tasks = await fetchAccessibleTasks(userId)
      setReminders(deriveDeadlineReminders(tasks, timeZone))
    } catch {
      setReminders({
        overdue: [],
        dueToday: [],
        dueTomorrow: [],
        upcoming: [],
        totalAlerts: 0,
      })
    } finally {
      setIsLoadingReminders(false)
    }
  }, [userId, timeZone])

  useEffect(() => {
    Promise.resolve().then(() => {
      loadNotificationsPage()
    })
  }, [loadNotificationsPage])

  useEffect(() => {
    Promise.resolve().then(() => {
      loadDeadlineReminders()
    })
  }, [loadDeadlineReminders])

  useEffect(() => {
    const unsubNotif = subscribeNotificationsChanged(() => {
      loadNotificationsPage()
    })
    const unsubPersonal = subscribePersonalDataChanged(() => {
      loadDeadlineReminders()
    })
    const unsubTeam = subscribeTeamDataChanged(() => {
      loadDeadlineReminders()
    })
    return () => {
      unsubNotif()
      unsubPersonal()
      unsubTeam()
    }
  }, [loadNotificationsPage, loadDeadlineReminders])

  const openTaskById = useCallback(
    async (taskId) => {
      if (!userId || !taskId || isResolvingTask) return
      setIsResolvingTask(true)
      try {
        const task = await resolveNotificationTask(userId, taskId)
        if (!task) {
          toast.error('This task was deleted or you no longer have access to it.')
          return
        }
        setSelectedTask(task)
      } catch (err) {
        toast.error(toFriendlyNotificationError(err, 'Unable to open linked task.'))
      } finally {
        setIsResolvingTask(false)
      }
    },
    [userId, isResolvingTask],
  )

  useEffect(() => {
    const taskParam = searchParams.get('task')
    if (taskParam && UUID_REGEX.test(taskParam) && userId) {
      Promise.resolve().then(() => {
        openTaskById(taskParam)
        const next = new URLSearchParams(searchParams)
        next.delete('task')
        setSearchParams(next, { replace: true })
      })
    }
  }, [searchParams, setSearchParams, userId, openTaskById])

  const handleNotificationClick = async (item) => {
    if (!item.isRead) {
      try {
        await markAsRead(item.id)
      } catch {
        // Error toast already handled in context
      }
    }
    if (item.relatedTaskId) {
      await openTaskById(item.relatedTaskId)
    }
  }

  const handleToggleRead = async (event, item) => {
    event.stopPropagation()
    try {
      if (item.isRead) {
        await markAsUnread(item.id)
      } else {
        await markAsRead(item.id)
      }
    } catch {
      // Error toast already handled in context
    }
  }

  const handleMarkAllRead = async () => {
    try {
      await markAllAsRead()
      toast.success('All notifications marked as read')
    } catch {
      // Error toast already handled in context
    }
  }

  const handleRefreshAll = async () => {
    await Promise.all([
      refreshGlobalNotifications(),
      loadNotificationsPage(),
      loadDeadlineReminders(),
    ])
    toast.success('Notifications refreshed')
  }

  const realtimeBadge =
    realtimeStatus === 'subscribed' ? (
      <Badge variant="success">Live updates</Badge>
    ) : realtimeStatus === 'connecting' ? (
      <Badge variant="neutral">Connecting...</Badge>
    ) : (
      <Badge variant="neutral">Manual refresh</Badge>
    )

  const selectedTeamInfo =
    selectedTask && !selectedTask.isPersonal && selectedTask.teamId
      ? teamLookup.get(selectedTask.teamId)
      : null

  const deadlineGroups = [
    {
      key: 'overdue',
      label: 'Overdue',
      variant: 'danger',
      items: reminders.overdue,
    },
    {
      key: 'dueToday',
      label: 'Due Today',
      variant: 'warning',
      items: reminders.dueToday,
    },
    {
      key: 'dueTomorrow',
      label: 'Due Tomorrow',
      variant: 'primary',
      items: reminders.dueTomorrow,
    },
    {
      key: 'upcoming',
      label: 'Next 7 Days',
      variant: 'neutral',
      items: reminders.upcoming,
    },
  ]

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Real-time database notifications and in-app deadline reminders."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {realtimeBadge}
            <Button variant="secondary" size="sm" onClick={handleRefreshAll}>
              <RefreshCw className="h-4 w-4" />
              Refresh
            </Button>
            <Button
              variant="secondary"
              size="sm"
              disabled={unreadCount === 0}
              onClick={handleMarkAllRead}
            >
              <CheckCheck className="h-4 w-4" />
              Mark all read
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Left/Main: Persistent Database Notifications */}
        <div className="space-y-4 lg:col-span-2">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Tabs
              tabs={[
                { value: 'all', label: 'All', count: activeTab === 'all' ? totalCount : undefined },
                { value: 'unread', label: 'Unread', count: unreadCount },
              ]}
              value={activeTab}
              onChange={(nextTab) => {
                setActiveTab(nextTab)
                setPage(1)
              }}
            />
            <div className="w-full sm:w-44">
              <Select
                aria-label="Filter notifications by type"
                value={typeFilter}
                onChange={(e) => {
                  setTypeFilter(e.target.value)
                  setPage(1)
                }}
                options={TYPE_OPTIONS}
              />
            </div>
          </div>

          {listError && (
            <Card className="border-red-300 bg-red-50/70 p-4 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/30 dark:text-red-300">
              {listError}
            </Card>
          )}

          {isLoadingList ? (
            <Card className="space-y-3 p-4">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="flex items-start gap-3">
                  <Skeleton className="h-8 w-8 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-3 w-3/4" />
                  </div>
                </div>
              ))}
            </Card>
          ) : items.length === 0 ? (
            <EmptyState
              icon={<Bell className="h-6 w-6" />}
              title={activeTab === 'unread' ? 'You are all caught up' : 'No notifications yet'}
              description={
                activeTab === 'unread'
                  ? 'Every notification has been marked as read.'
                  : 'Task assignments and workspace notifications will appear here automatically.'
              }
            />
          ) : (
            <Card className="divide-y divide-[var(--border-subtle)] p-0">
              {items.map((item) => (
                <div
                  key={item.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleNotificationClick(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      handleNotificationClick(item)
                    }
                  }}
                  className={`tf-row-interactive flex w-full cursor-pointer items-start gap-3.5 px-5 py-4 text-left focus:outline-none focus:ring-2 focus:ring-inset focus:ring-primary-500 ${
                    !item.isRead ? 'bg-primary-500/10' : ''
                  }`}
                >
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--bg-surface-muted)]">
                    {getNotificationIcon(item.type)}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-[var(--text-primary)]">
                        {item.title}
                      </p>
                      {!item.isRead && <Badge variant="primary">New</Badge>}
                      <Badge variant="neutral">{item.type}</Badge>
                    </div>
                    <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
                      {item.message}
                    </p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-3 text-xs text-[var(--text-muted)]">
                      <span>{formatRelativeTimestamp(item.createdAt)}</span>
                      {item.relatedTaskId && (
                        <span className="inline-flex items-center gap-1 font-medium text-primary-600 dark:text-primary-400">
                          <ExternalLink className="h-3 w-3" />
                          View task
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => handleToggleRead(e, item)}
                    title={item.isRead ? 'Mark as unread' : 'Mark as read'}
                    aria-label={item.isRead ? 'Mark as unread' : 'Mark as read'}
                    className="mt-1 rounded-md p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)]"
                  >
                    {item.isRead ? (
                      <RotateCcw className="h-4 w-4" />
                    ) : (
                      <Check className="h-4 w-4 text-primary-500" />
                    )}
                  </button>
                </div>
              ))}
            </Card>
          )}

          {totalPages > 1 && (
            <div className="flex items-center justify-between pt-1 text-xs text-[var(--text-secondary)]">
              <span>
                Page {page} of {totalPages} ({totalCount} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                >
                  <ChevronLeft className="h-4 w-4" />
                  Previous
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                >
                  Next
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Right: In-App Calculated Deadline Alerts */}
        <div className="space-y-4">
          <Card className="space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2">
                  <CalendarClock className="h-4 w-4 text-primary-500" />
                  <h2 className="text-sm font-semibold text-[var(--text-primary)]">
                    Deadline Alerts
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-[var(--text-muted)]">
                  Calculated in-app from active task due dates
                </p>
              </div>
              {reminders.totalAlerts > 0 && (
                <Badge variant={reminders.overdue.length > 0 ? 'danger' : 'warning'}>
                  {reminders.totalAlerts}
                </Badge>
              )}
            </div>

            {isLoadingReminders ? (
              <div className="space-y-2.5">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : reminders.totalAlerts === 0 ? (
              <p className="rounded-lg border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
                No overdue or upcoming deadlines in the next 7 days.
              </p>
            ) : (
              <div className="space-y-4">
                {deadlineGroups.map((group) =>
                  group.items.length === 0 ? null : (
                    <div key={group.key} className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-secondary)]">
                          {group.key === 'overdue' && (
                            <AlertTriangle className="h-3.5 w-3.5 text-red-500" />
                          )}
                          {group.label}
                        </span>
                        <Badge variant={group.variant}>{group.items.length}</Badge>
                      </div>
                      <div className="space-y-1.5">
                        {group.items.slice(0, 5).map((task) => (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => setSelectedTask(task)}
                            className="flex w-full items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] px-3 py-2 text-left transition hover:border-primary-400 hover:bg-[var(--bg-surface-muted)]"
                          >
                            <span className="truncate text-xs font-medium text-[var(--text-primary)]">
                              {task.title}
                            </span>
                            <span className="shrink-0 text-[11px] text-[var(--text-muted)]">
                              {formatShortDate(task.dueDate)}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ),
                )}
              </div>
            )}
          </Card>
        </div>
      </div>

      {/* Task Details Modals for Linked Notifications / Deadline Alerts */}
      {selectedTask?.isPersonal ? (
        <PersonalTaskDetailsModal
          task={selectedTask}
          open={Boolean(selectedTask)}
          onClose={() => setSelectedTask(null)}
        />
      ) : (
        <TeamTaskDetailsModal
          task={selectedTask}
          teamName={selectedTeamInfo?.name || 'Team Workspace'}
          teamRole={selectedTeamInfo?.role || 'member'}
          open={Boolean(selectedTask)}
          onClose={() => setSelectedTask(null)}
        />
      )}
    </div>
  )
}
