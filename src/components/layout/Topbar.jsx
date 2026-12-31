import { useEffect, useRef, useState } from 'react'
import { Bell, Check, ChevronDown, LogOut, Menu, Plus, Search, Settings, User, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { Dropdown, DropdownItem } from '../common'
import {
  PlaygroundButton,
  PlaygroundThemeSwitcher,
} from '../creative-playground/PlaygroundUI'
import { useAuth } from '../../hooks/useAuth'
import { useNotifications } from '../../hooks/useNotifications'
import { useTheme } from '../../hooks/useTheme'
import { computeInitials } from '../../services/profileService'
import { formatRelativeTimestamp } from '../../utils/dateUtils'

export function Topbar({ onOpenMobileMenu, onOpenCreateTask }) {
  const location = useLocation()
  const navigate = useNavigate()
  const { user, profile, signOut } = useAuth()
  const { preference, setTheme } = useTheme()
  const { notifications, unreadCount, markAsRead } = useNotifications()
  const [globalSearch, setGlobalSearch] = useState('')
  const searchInputRef = useRef(null)

  const displayName =
    profile?.full_name || user?.email?.split('@')[0] || 'Account'
  const displayEmail = profile?.email || user?.email || ''
  const initials = computeInitials(displayName, displayEmail)
  const badgeCount = unreadCount > 99 ? '99+' : unreadCount

  useEffect(() => {
    const handler = (event) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const handleSignOut = async () => {
    try {
      await signOut()
      toast.success('Signed out successfully')
      navigate('/login', { replace: true })
    } catch (err) {
      toast.error(err?.message || 'Unable to sign out right now.')
    }
  }

  const handleGlobalSearchSubmit = (e) => {
    e.preventDefault()
    const trimmed = globalSearch.trim()
    if (location.pathname !== '/app/tasks' || trimmed) {
      navigate(trimmed ? `/app/tasks?q=${encodeURIComponent(trimmed)}` : '/app/tasks')
    }
  }

  const handleDropdownNotificationClick = async (item) => {
    if (!item.isRead) {
      try {
        await markAsRead(item.id)
      } catch {
        // Error toast handled in NotificationContext
      }
    }
    if (item.relatedTaskId) {
      navigate(`/app/notifications?task=${encodeURIComponent(item.relatedTaskId)}`)
    } else {
      navigate('/app/notifications')
    }
  }

  return (
    <header className="sticky top-0 z-30 flex min-h-[64px] items-center justify-between gap-2 border-b border-[var(--border-subtle)] bg-[var(--bg-page)]/95 px-3 backdrop-blur-sm sm:min-h-[75px] sm:gap-3 sm:px-7">
      {/* Left: Mobile Menu & Creative Playground Search Bar */}
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="shrink-0 rounded-lg p-2 text-[var(--text-primary)] hover:bg-[var(--bg-surface)] lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <form
          onSubmit={handleGlobalSearchSubmit}
          className="flex w-full max-w-[420px] items-center gap-2 rounded-[11px] border-[1.7px] border-[#202124] bg-[var(--bg-surface)] px-2.5 sm:gap-2.5 sm:px-3 dark:border-[#fff9ed]"
        >
          <Search className="h-4 w-4 shrink-0 text-[var(--text-primary)]" />
          <input
            ref={searchInputRef}
            type="search"
            value={globalSearch}
            onChange={(e) => setGlobalSearch(e.target.value)}
            placeholder="Search tasks..."
            aria-label="Search tasks and projects"
            className="w-full min-w-0 bg-transparent py-2 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none sm:py-2.5"
          />
          {globalSearch ? (
            <button
              type="button"
              onClick={() => setGlobalSearch('')}
              aria-label="Clear search"
              className="p-0.5 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            <kbd className="hidden whitespace-nowrap rounded border border-[var(--border-subtle)] px-1.5 py-0.5 text-[11px] text-[var(--text-muted)] sm:inline-block">
              Ctrl K
            </kbd>
          )}
        </form>
      </div>

      {/* Right: Quick Create, Theme, Notifications, User */}
      <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
        <button
          type="button"
          onClick={onOpenCreateTask}
          aria-label="Create new task"
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl border-[1.6px] border-[#202124] bg-[#FF9078] text-[#202124] shadow-[0_2px_0_#202124] active:translate-y-0.5 sm:hidden"
        >
          <Plus className="h-4 w-4" strokeWidth={2.5} />
        </button>

        <div className="hidden sm:block">
          <PlaygroundButton variant="primary" onClick={onOpenCreateTask}>
            <Plus className="h-4 w-4" />
            <span className="hidden md:inline">New task</span>
          </PlaygroundButton>
        </div>

        <div className="hidden sm:block">
          <PlaygroundThemeSwitcher preference={preference} change={setTheme} />
        </div>

        {/* Notifications Dropdown */}
        <Dropdown
          trigger={
            <button
              type="button"
              aria-label={`Notifications (${unreadCount} unread)`}
              className="relative inline-flex h-9 w-9 items-center justify-center rounded-lg text-[var(--text-primary)] transition hover:bg-[var(--bg-surface)]"
            >
              <Bell className="h-5 w-5" />
              {unreadCount > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full border border-[#202124] bg-[#FF9078] px-1 text-[10px] font-extrabold text-[#202124]">
                  {badgeCount}
                </span>
              )}
            </button>
          }
        >
          <div className="w-[min(18rem,calc(100vw-2rem))] p-1">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-2.5 py-2">
              <span className="text-xs font-bold">Notifications</span>
              <Link
                to="/app/notifications"
                className="text-xs font-semibold text-primary-600 hover:underline dark:text-primary-400"
              >
                View all
              </Link>
            </div>
            <div className="max-h-64 divide-y divide-[var(--border-subtle)] overflow-y-auto">
              {notifications.length === 0 ? (
                <p className="px-3 py-6 text-center text-xs text-[var(--text-muted)]">
                  No notifications yet
                </p>
              ) : (
                notifications.slice(0, 5).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleDropdownNotificationClick(item)}
                    className="flex w-full items-start gap-2.5 px-2.5 py-2.5 text-left transition hover:bg-[var(--bg-surface-muted)]"
                  >
                    <span
                      className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${
                        item.isRead ? 'bg-transparent' : 'bg-[#FF9078]'
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold">{item.title}</p>
                      <p className="line-clamp-2 text-[11px] text-[var(--text-secondary)]">
                        {item.message}
                      </p>
                      <p className="mt-0.5 text-[10px] text-[var(--text-muted)]">
                        {formatRelativeTimestamp(item.createdAt)}
                      </p>
                    </div>
                    {!item.isRead && (
                      <Check className="mt-1 h-3.5 w-3.5 shrink-0 text-[#c94a32] dark:text-[#FF9078]" />
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        </Dropdown>

        {/* User Profile Dropdown */}
        <Dropdown
          trigger={
            <button
              type="button"
              aria-label="User profile menu"
              className="flex items-center gap-1.5 rounded-full p-0.5 transition hover:opacity-90"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-full border-[1.8px] border-[#202124] bg-[#FFDC59] text-xs font-extrabold text-[#202124]">
                {initials}
              </span>
              <ChevronDown className="hidden h-4 w-4 text-[var(--text-primary)] sm:block" />
            </button>
          }
        >
          <div className="border-b border-[var(--border-subtle)] px-3 py-2">
            <p className="truncate text-sm font-bold">{displayName}</p>
            <p className="truncate text-xs text-[var(--text-muted)]">{displayEmail}</p>
          </div>
          <DropdownItem icon={<User className="h-4 w-4" />} onClick={() => navigate('/app/profile')}>
            Profile
          </DropdownItem>
          <DropdownItem
            icon={<Settings className="h-4 w-4" />}
            onClick={() => navigate('/app/settings')}
          >
            Settings
          </DropdownItem>
          <DropdownItem
            danger
            icon={<LogOut className="h-4 w-4" />}
            onClick={handleSignOut}
          >
            Sign Out
          </DropdownItem>
        </Dropdown>
      </div>
    </header>
  )
}
