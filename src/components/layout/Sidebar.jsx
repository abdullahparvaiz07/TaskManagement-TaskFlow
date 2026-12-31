import { AnimatePresence, motion } from 'motion/react'
import {
  BarChart3,
  Bell,
  Calendar,
  CheckSquare,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  FolderKanban,
  Folders,
  LayoutDashboard,
  Settings,
  ShieldCheck,
  Users,
  WandSparkles,
  X,
} from 'lucide-react'
import { Link, NavLink } from 'react-router-dom'
import { Avatar } from '../common'
import { PlaygroundLogo, PlaygroundThemeSwitcher } from '../creative-playground/PlaygroundUI'
import { useAuth } from '../../hooks/useAuth'
import { useNotifications } from '../../hooks/useNotifications'
import { useTheme } from '../../hooks/useTheme'
import { useWorkspace } from '../../hooks/useWorkspace'
import { computeInitials } from '../../services/profileService'

const NAV_ITEMS = [
  { to: '/app', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/app/tasks', label: 'My Tasks', icon: CheckSquare },
  { to: '/app/projects', label: 'Projects', icon: Folders },
  { to: '/app/teams', label: 'Teams', icon: Users },
  { to: '/app/calendar', label: 'Calendar', icon: Calendar },
  { to: '/app/kanban', label: 'Kanban', icon: FolderKanban },
  { to: '/app/notifications', label: 'Notifications', icon: Bell, badgeKey: 'notifications' },
  { to: '/app/analytics', label: 'Analytics', icon: BarChart3 },
]

export function Sidebar({ collapsed, onToggleCollapse, mobileOpen, onCloseMobile }) {
  const { user, profile, isSystemAdmin } = useAuth()
  const { unreadCount } = useNotifications()
  const { preference, setTheme } = useTheme()
  const { teams, activeWorkspaceId, setActiveWorkspaceId, activeWorkspaceName } = useWorkspace()

  const displayEmail = profile?.email || user?.email || ''
  const displayName = profile?.full_name || displayEmail.split('@')[0] || 'Account'
  const displayRole = isSystemAdmin ? 'System Admin' : profile?.role_title || 'Member'
  const initials = computeInitials(displayName, displayEmail)
  const avatarColor = profile?.avatar_color || '#FFDC59'
  const workspaceInitial = (activeWorkspaceName || 'W').trim().charAt(0).toUpperCase()

  const sidebarContent = (isMobile = false) => (
    <div className="flex h-full flex-col border-r-[1.8px] border-[#202124] bg-[var(--bg-page)] dark:border-[#51594f]">
      {/* Brand Header */}
      <div className="flex h-[75px] items-center justify-between px-4">
        {collapsed && !isMobile ? (
          <Link to="/" aria-label="TaskFlow home" className="focus-visible:outline-none">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl border-[1.6px] border-[#202124] bg-[#FF9078] font-bold text-[#202124]">
              T
            </span>
          </Link>
        ) : (
          <div className="min-w-0 scale-90 origin-left">
            <PlaygroundLogo href="/" />
          </div>
        )}

        {isMobile ? (
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation menu"
            className="rounded-lg p-1.5 text-[var(--text-primary)] hover:bg-[var(--bg-surface)]"
          >
            <X className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            className="hidden rounded-lg p-1.5 text-[var(--text-muted)] transition hover:bg-[var(--bg-surface)] hover:text-[var(--text-primary)] lg:inline-flex"
          >
            {collapsed ? (
              <ChevronRight className="h-4 w-4" />
            ) : (
              <ChevronLeft className="h-4 w-4" />
            )}
          </button>
        )}
      </div>

      {/* Workspace Switcher matching CreativeDashboardShell */}
      {(!collapsed || isMobile) && (
        <div className="px-3.5 pb-4">
          <div className="flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2.5">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#202124] bg-[#FFDC59] text-sm font-extrabold text-[#202124]">
              {workspaceInitial}
            </span>
            <div className="min-w-0 flex-1">
              <label
                htmlFor={isMobile ? 'ws-select-mobile' : 'ws-select-desktop'}
                className="block text-[10px] font-medium text-[var(--text-muted)]"
              >
                Workspace
              </label>
              <select
                id={isMobile ? 'ws-select-mobile' : 'ws-select-desktop'}
                value={activeWorkspaceId}
                onChange={(e) => setActiveWorkspaceId(e.target.value)}
                className="w-full cursor-pointer truncate bg-[var(--bg-surface)] text-xs font-bold text-[var(--text-primary)] focus:outline-none"
              >
                <option value="all">All Workspaces</option>
                <option value="personal">Personal Workspace</option>
                {teams.map((team) => (
                  <option key={team.id} value={team.id}>
                    Team: {team.name}
                  </option>
                ))}
              </select>
            </div>
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 text-[var(--text-muted)]" />
          </div>
        </div>
      )}

      {/* Navigation Links */}
      <nav aria-label="Main navigation" className="flex-1 space-y-1 overflow-y-auto px-3.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon
          const badgeValue = item.badgeKey === 'notifications' ? unreadCount : 0

          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.end}
              onClick={isMobile ? onCloseMobile : undefined}
              title={collapsed && !isMobile ? item.label : undefined}
              className={({ isActive }) =>
                `flex items-center justify-between rounded-lg px-2.5 py-2.5 text-[13.5px] transition ${
                  isActive
                    ? 'bg-[#FF9078] font-extrabold text-[#202124]'
                    : 'font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
                } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`
              }
            >
              <span className="flex min-w-0 items-center gap-3">
                <Icon className="h-[19px] w-[19px] shrink-0" strokeWidth={2.15} />
                {(!collapsed || isMobile) && <span className="truncate">{item.label}</span>}
              </span>
              {(!collapsed || isMobile) && badgeValue > 0 && (
                <span className="rounded-full border border-[#202124] bg-[#FFDC59] px-1.5 py-0.5 text-[10px] font-extrabold text-[#202124]">
                  {badgeValue > 99 ? '99+' : badgeValue}
                </span>
              )}
            </NavLink>
          )
        })}

        {isSystemAdmin && (
          <NavLink
            to="/app/admin"
            onClick={isMobile ? onCloseMobile : undefined}
            title={collapsed && !isMobile ? 'Admin Console' : undefined}
            className={({ isActive }) =>
              `flex items-center justify-between rounded-lg px-2.5 py-2.5 text-[13.5px] transition ${
                isActive
                  ? 'bg-[#FF9078] font-extrabold text-[#202124]'
                  : 'font-semibold text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
              } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`
            }
          >
            <span className="flex min-w-0 items-center gap-3">
              <ShieldCheck className="h-[19px] w-[19px] shrink-0" strokeWidth={2.15} />
              {(!collapsed || isMobile) && <span className="truncate">Admin Console</span>}
            </span>
            {(!collapsed || isMobile) && (
              <span className="rounded-full border border-[#202124] bg-[#FFDC59] px-1.5 py-0.5 text-[10px] font-extrabold text-[#202124]">
                Admin
              </span>
            )}
          </NavLink>
        )}
      </nav>

      {/* Bottom Note, Mobile Theme Switcher, Settings & Profile */}
      <div className="mt-auto space-y-2 px-3.5 pb-4 pt-4">
        {isMobile && (
          <div className="flex items-center justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 sm:hidden">
            <span className="text-xs font-bold text-[var(--text-secondary)]">Theme</span>
            <PlaygroundThemeSwitcher preference={preference} change={setTheme} />
          </div>
        )}

        {(!collapsed || isMobile) && (
          <div className="rounded-2xl border-[1.7px] border-[#202124] bg-[#96CFF0] p-3 text-center text-[#202124] shadow-[0_3px_0_#202124] dark:shadow-[0_3px_0_#0b100c]">
            <WandSparkles className="mx-auto mb-1 h-6 w-6 -rotate-12" />
            <strong className="block text-base font-extrabold tracking-tight">
              Make it happen.
            </strong>
            <p className="mt-1 text-[11px] leading-snug">
              One task at a time is still progress.
            </p>
          </div>
        )}

        <NavLink
          to="/app/settings"
          onClick={isMobile ? onCloseMobile : undefined}
          title={collapsed && !isMobile ? 'Settings' : undefined}
          className={({ isActive }) =>
            `flex items-center gap-3 rounded-lg px-2.5 py-2 text-[13.5px] font-semibold transition ${
              isActive
                ? 'bg-[#FF9078] font-extrabold text-[#202124]'
                : 'text-[var(--text-primary)] hover:bg-[var(--bg-surface)]'
            } ${collapsed && !isMobile ? 'justify-center px-2' : ''}`
          }
        >
          <Settings className="h-[18px] w-[18px] shrink-0" />
          {(!collapsed || isMobile) && <span>Settings</span>}
        </NavLink>

        <Link
          to="/app/profile"
          onClick={isMobile ? onCloseMobile : undefined}
          className={`flex items-center gap-2.5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2 transition hover:border-[#202124] dark:hover:border-[#fff9ed] ${
            collapsed && !isMobile ? 'justify-center' : ''
          }`}
        >
          <Avatar
            name={displayName}
            initials={initials}
            color={avatarColor}
            size="sm"
          />
          {(!collapsed || isMobile) && (
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-bold">{displayName}</p>
              <p className="truncate text-[11px] text-[var(--text-muted)]">{displayRole}</p>
            </div>
          )}
        </Link>
      </div>
    </div>
  )

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden shrink-0 transition-all duration-200 lg:block ${
          collapsed ? 'w-[74px]' : 'w-[232px]'
        }`}
      >
        <div className="sticky top-0 h-screen">{sidebarContent(false)}</div>
      </aside>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <div className="fixed inset-0 z-50 flex lg:hidden" role="dialog" aria-modal="true">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="fixed inset-0 bg-[#202124]/50"
              onClick={onCloseMobile}
              aria-hidden="true"
            />
            <motion.div
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 400, damping: 34 }}
              className="relative z-10 h-full w-[250px] max-w-[85vw]"
            >
              {sidebarContent(true)}
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  )
}
