# TaskFlow — Notifications & Analytics Integration Guide (Phase 9)

This document describes the live Supabase-backed Notification Center, Topbar notification dropdown, Realtime subscription behavior, in-app Deadline Alerts, Advanced Analytics, CSV export, and removal of all remaining application mock state completed in Phase 9.

## 1. Notification Architecture

### Database Constraints & Supported Operations
Under `supabase/migrations/0004_rls_policies.sql`:
- `authenticated` has `SELECT` and column-restricted `UPDATE (is_read)` privileges on `public.notifications`.
- `INSERT` and `DELETE` on `public.notifications` are revoked from `authenticated` (notifications are created exclusively by trusted database triggers).
- RLS policies `notifications_select_own` and `notifications_update_own_read_status` restrict reads and `is_read` updates to `user_id = auth.uid()`.

### Supported Notification Event Matrix
Under `supabase/migrations/0005_triggers_and_rpc.sql`:
- `assignment`: Generated automatically by `trg_notify_task_assigned` (`AFTER INSERT ON public.task_assignees`) when a user is assigned to a task by another user.
- Additional notification types (`comment`, `mention`, `team`, `system`) are supported by the UI filter (`notification_type` enum) if future database triggers emit them; no frontend fabrication is performed.

### Service, Context, and Realtime Subscription
- `src/services/notificationService.js`:
  - `getNotifications({ userId, unreadOnly, typeFilter, page, pageSize })`: Server-side paginated query ordered by `created_at DESC`.
  - `getUnreadNotificationCount(userId)`: Lightweight `head: true` count query (`is_read = false`).
  - `markNotificationAsRead(userId, notificationId)` / `markNotificationAsUnread(userId, notificationId)` / `markAllNotificationsAsRead(userId)`.
  - `resolveNotificationTask(userId, relatedTaskId)`: Resolves an authorized task via RLS so deleted or inaccessible tasks return `null` cleanly.
- `src/context/NotificationContext.jsx` & `src/hooks/useNotifications.js`:
  - Shares live `notifications` (latest 20) and `unreadCount` between `Topbar` (`99+` cap) and `NotificationsPage`.
  - Subscribes to Supabase Realtime `postgres_changes` (`INSERT` and `UPDATE` on `public.notifications` filtered by `user_id=eq.${userId}`) with deduplication by `id`, reconnect refetch, and automatic fallback to manual refresh + `dataEvents` if Realtime publication is not enabled for `public.notifications`.
  - Clears all state immediately on sign-out or recovery sessions.

### In-App Deadline Alerts
- `deriveDeadlineReminders(tasks, timeZone)` in `src/utils/taskStats.js` calculates **Overdue**, **Due Today**, **Due Tomorrow**, and **Next 7 Days** reminders in-app from active accessible tasks.
- These alerts are clearly labeled in `NotificationsPage.jsx` as **Calculated in-app from active task due dates** and are not stored in `public.notifications`.

## 2. Advanced Analytics Architecture

- `src/services/analyticsService.js` (`fetchAnalyticsSnapshot(userId)`): Fetches accessible tasks, projects, teams, and authorized teammate profiles (`get_team_profiles`).
- `src/hooks/useAnalytics.js`: Provides workspace (`all`, `personal`, `team`, or individual team), project, assignee, and trend-window (`7d`, `30d`, `90d`) filters synchronized with `WorkspaceContext` and `dataEvents`.
- `src/utils/taskStats.js`:
  - `deriveAnalyticsMetrics`: Total, completed, to-do, in-progress, overdue, completion rate, created/completed in period, assigned-to-me count, and average cycle time (`completed_at - created_at`).
  - `deriveCreationVsCompletionTrend`: Daily `created_at` vs. `completed_at` counts across the selected window in the user's configured timezone.
  - `deriveTeamWorkload`: Per-assignee breakdown (`completed`, `inProgress`, `overdue`, `completionRate`). Multi-assignee tasks count toward each assigned member's workload while summary KPIs count unique tasks.
  - `deriveProjectAnalytics`: Per-project task counts, overdue counts, and completion rates.
- `src/utils/csvExport.js`: Exports filtered analytics tasks to CSV with RFC-4180 quoting and spreadsheet formula-injection neutralization (`'`).

## 3. Mock Data Removal & Remaining Static UI

- Removed obsolete mock files: `src/context/AppDataContext.jsx`, `src/context/appDataContextObject.js`, `src/hooks/useAppData.js`, `src/data/mockData.js`, `src/features/tasks/TaskFormModal.jsx`, and `src/features/tasks/TaskDetailsModal.jsx`.
- Migrated `Sidebar.jsx`, `Topbar.jsx`, `ProfilePage.jsx`, `SettingsPage.jsx`, and `App.jsx` to `AuthContext`, `NotificationContext`, `useDashboard`, and per-user `localStorage` settings (`useUserSettings.js`).
- `LandingPage.jsx` retains its static marketing product preview intentionally.
