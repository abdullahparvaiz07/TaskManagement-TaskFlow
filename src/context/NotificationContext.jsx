import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { useAuth } from '../hooks/useAuth'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import {
  getNotifications,
  getUnreadNotificationCount,
  markAllNotificationsAsRead,
  markNotificationAsRead,
  markNotificationAsUnread,
  toFriendlyNotificationError,
} from '../services/notificationService'
import {
  notifyNotificationsChanged,
  subscribeNotificationsChanged,
} from '../utils/dataEvents'
import { mapNotificationRow } from '../utils/dataMappers'
import { NotificationContext } from './notificationContextObject'

const RECENT_NOTIFICATIONS_LIMIT = 20

export function NotificationProvider({ children }) {
  const { user, isAuthenticated, isRecoverySession } = useAuth()
  const userId = isAuthenticated && !isRecoverySession ? user?.id ?? null : null

  const [notifications, setNotifications] = useState([])
  const [unreadCount, setUnreadCount] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState(null)
  const [realtimeStatus, setRealtimeStatus] = useState('idle')

  const requestSeqRef = useRef(0)
  const userIdRef = useRef(userId)

  useEffect(() => {
    userIdRef.current = userId
  }, [userId])

  const fetchLatest = useCallback(
    async ({ silent = false } = {}) => {
      if (!userId || !isSupabaseConfigured || !supabase) {
        return
      }

      const seq = ++requestSeqRef.current
      if (!silent) {
        setIsLoading(true)
      }
      setError(null)

      try {
        const [listResult, countResult] = await Promise.all([
          getNotifications({
            userId,
            unreadOnly: false,
            typeFilter: 'all',
            page: 1,
            pageSize: RECENT_NOTIFICATIONS_LIMIT,
          }),
          getUnreadNotificationCount(userId),
        ])

        if (seq !== requestSeqRef.current || userIdRef.current !== userId) {
          return
        }

        setNotifications(listResult.notifications)
        setUnreadCount(countResult)
      } catch (err) {
        if (seq !== requestSeqRef.current || userIdRef.current !== userId) {
          return
        }
        setError(toFriendlyNotificationError(err, 'Failed to load notifications.'))
      } finally {
        if (seq === requestSeqRef.current) {
          setIsLoading(false)
        }
      }
    },
    [userId],
  )

  useEffect(() => {
    if (!userId || !isSupabaseConfigured || !supabase) {
      requestSeqRef.current += 1
      Promise.resolve().then(() => {
        setNotifications([])
        setUnreadCount(0)
        setIsLoading(false)
        setError(null)
        setRealtimeStatus('idle')
      })
      return undefined
    }

    let isDisposed = false
    let hasSubscribedOnce = false

    Promise.resolve().then(() => {
      if (!isDisposed) {
        setRealtimeStatus('connecting')
        fetchLatest()
      }
    })

    const unsubscribeEvents = subscribeNotificationsChanged(() => {
      if (!isDisposed) {
        fetchLatest({ silent: true })
      }
    })

    const channel = supabase
      .channel(`notifications:user:${userId}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (isDisposed || !payload?.new) return
          const mapped = mapNotificationRow(payload.new)
          if (!mapped) return

          setNotifications((prev) => {
            if (prev.some((item) => item.id === mapped.id)) {
              return prev
            }
            return [mapped, ...prev].slice(0, RECENT_NOTIFICATIONS_LIMIT)
          })

          if (!mapped.isRead) {
            setUnreadCount((prev) => prev + 1)
          }
        },
      )
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'notifications',
          filter: `user_id=eq.${userId}`,
        },
        (payload) => {
          if (isDisposed || !payload?.new) return
          const mapped = mapNotificationRow(payload.new)
          if (!mapped) return

          let wasUnread = null
          setNotifications((prev) =>
            prev.map((item) => {
              if (item.id === mapped.id) {
                wasUnread = !item.isRead
                return mapped
              }
              return item
            }),
          )

          if (wasUnread === true && mapped.isRead) {
            setUnreadCount((prev) => Math.max(0, prev - 1))
          } else if (wasUnread === false && !mapped.isRead) {
            setUnreadCount((prev) => prev + 1)
          } else {
            getUnreadNotificationCount(userId)
              .then((count) => {
                if (!isDisposed && userIdRef.current === userId) {
                  setUnreadCount(count)
                }
              })
              .catch(() => {})
          }
        },
      )
      .subscribe((status) => {
        if (isDisposed) return
        if (status === 'SUBSCRIBED') {
          setRealtimeStatus('subscribed')
          if (hasSubscribedOnce) {
            fetchLatest({ silent: true })
          }
          hasSubscribedOnce = true
        } else if (
          status === 'CHANNEL_ERROR' ||
          status === 'TIMED_OUT' ||
          status === 'CLOSED'
        ) {
          setRealtimeStatus('fallback')
        }
      })

    return () => {
      isDisposed = true
      unsubscribeEvents()
      supabase.removeChannel(channel)
    }
  }, [userId, fetchLatest])

  const markAsRead = useCallback(
    async (notificationId) => {
      if (!userId || !notificationId) return null
      const target = notifications.find((item) => item.id === notificationId)
      const wasUnread = target ? !target.isRead : false

      if (target) {
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notificationId ? { ...item, isRead: true } : item,
          ),
        )
        if (wasUnread) {
          setUnreadCount((prev) => Math.max(0, prev - 1))
        }
      }

      try {
        const updated = await markNotificationAsRead(userId, notificationId)
        notifyNotificationsChanged()
        return updated
      } catch (err) {
        if (target) {
          setNotifications((prev) =>
            prev.map((item) => (item.id === notificationId ? target : item)),
          )
          if (wasUnread) {
            setUnreadCount((prev) => prev + 1)
          }
        }
        toast.error(toFriendlyNotificationError(err, 'Failed to mark notification as read.'))
        throw err
      }
    },
    [userId, notifications],
  )

  const markAsUnread = useCallback(
    async (notificationId) => {
      if (!userId || !notificationId) return null
      const target = notifications.find((item) => item.id === notificationId)
      const wasRead = target ? target.isRead : false

      if (target) {
        setNotifications((prev) =>
          prev.map((item) =>
            item.id === notificationId ? { ...item, isRead: false } : item,
          ),
        )
        if (wasRead) {
          setUnreadCount((prev) => prev + 1)
        }
      }

      try {
        const updated = await markNotificationAsUnread(userId, notificationId)
        notifyNotificationsChanged()
        return updated
      } catch (err) {
        if (target) {
          setNotifications((prev) =>
            prev.map((item) => (item.id === notificationId ? target : item)),
          )
          if (wasRead) {
            setUnreadCount((prev) => Math.max(0, prev - 1))
          }
        }
        toast.error(toFriendlyNotificationError(err, 'Failed to mark notification as unread.'))
        throw err
      }
    },
    [userId, notifications],
  )

  const markAllAsRead = useCallback(async () => {
    if (!userId) return
    const previousNotifications = notifications
    const previousUnreadCount = unreadCount

    setNotifications((prev) => prev.map((item) => ({ ...item, isRead: true })))
    setUnreadCount(0)

    try {
      await markAllNotificationsAsRead(userId)
      notifyNotificationsChanged()
    } catch (err) {
      setNotifications(previousNotifications)
      setUnreadCount(previousUnreadCount)
      toast.error(toFriendlyNotificationError(err, 'Failed to mark all notifications as read.'))
      throw err
    }
  }, [userId, notifications, unreadCount])

  const value = useMemo(
    () => ({
      notifications,
      unreadCount,
      isLoading,
      error,
      realtimeStatus,
      refresh: () => fetchLatest({ silent: false }),
      markAsRead,
      markAsUnread,
      markAllAsRead,
    }),
    [
      notifications,
      unreadCount,
      isLoading,
      error,
      realtimeStatus,
      fetchLatest,
      markAsRead,
      markAsUnread,
      markAllAsRead,
    ],
  )

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  )
}
