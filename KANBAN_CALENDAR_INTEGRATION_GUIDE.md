# TaskFlow — Kanban & Calendar Integration Guide (Phase 8)

This guide documents TaskFlow's live Supabase-backed **Kanban Board** and **Calendar View**, including shared task services, optimistic drag-and-drop updates, `kanban_order` persistence, visible-range Calendar queries, and cross-page synchronization.

---

## 1. Shared Task Data Architecture

Both Kanban and Calendar consume the same PostgreSQL `tasks` table via `src/services/taskService.js` (no separate Kanban or Calendar tables):

- **`src/hooks/useKanban.js`**: Fetches `fetchAccessibleTasks()`, `fetchAccessibleProjects()`, and `fetchTeamProfilesMap()` in parallel, applies `WorkspaceContext` + board filters + sorting, and manages optimistic status/order mutations with rollback.
- **`src/hooks/useCalendarTasks.js`**: Computes the 42-day monthly grid (`getMonthCalendarGrid`), queries only tasks whose `due_date` falls within `[grid[0].iso .. grid[41].iso]` via `getTasksInDateRange()`, loads open undated tasks via `getUndatedTasks()`, and supports optimistic due-date rescheduling.

---

## 2. Kanban Board & Optimistic Rollback

- **Columns:** `todo` (`To Do`), `in_progress` (`In Progress`), `completed` (`Completed`). Overdue is derived from `dueDate < todayInUserTimezone && status !== 'completed'`.
- **Card Ordering:** Uses the existing `kanban_order` column (`tasks_kanban_order_non_negative` constraint & `idx_tasks_team_status_order` index). When sorted by `Board Order`, cross-column drops and same-column reorders persist `kanban_order`.
- **Optimistic Flow:**
  1. Checks `canMoveTask(task)` and per-task `pendingTaskIds` lock.
  2. Snapshots previous state and updates the UI immediately.
  3. Calls `updatePersonalTask` or `updateTeamTask` (letting DB trigger `guard_and_timestamp_task` manage `completed_at`).
  4. Reconciles with the returned DB row and notifies `dataEvents.js`.
  5. On error: restores the snapshot, shows a Sonner error toast, and refreshes authoritative DB data.
- **Accessibility:** Supports `PointerSensor`, `KeyboardSensor`, and an inline **"Move to..."** `<select>` on every movable card.

---

## 3. Calendar Query, Date Safety & Rescheduling

- **Visible-Range Queries:** `getTasksInDateRange()` uses inclusive `.gte('due_date', startDate).lte('due_date', endDate)` with `.range()` pagination (`1,000` rows/batch) and `requestIdRef` cancellation so rapid month switching never shows stale data.
- **Timezone Safety:** `due_date` is stored as a PostgreSQL `date` (`YYYY-MM-DD`) and rendered/compared as a date-only string without UTC-offset shifting. Today & overdue checks use `getTodayInTimezone(profile.timezone)`.
- **Task Creation & Rescheduling:**
  - Clicking **Add Task** prepopulates `defaultDueDate={selectedISO}` in `PersonalTaskFormModal` or `TeamTaskFormModal`.
  - Dragging an authorized task (`canEditFullTeamTask` or personal owner) onto any day cell optimistically updates `due_date` with rollback on error. Assigned-only team members (who cannot modify `due_date` per `guard_and_timestamp_task`) have calendar drag disabled.

---

## 4. Cross-Page Synchronization & Remaining Demo Scope

- Every Kanban and Calendar mutation triggers `notifyPersonalDataChanged()` or `notifyTeamDataChanged()`, keeping Dashboard, My Tasks, Kanban, Calendar, and Projects synchronized.
- **Remaining Demo Mode (Phase 9):** Notifications and Analytics remain in demo mode.

---

## 5. Manual Testing Checklist

1. **Kanban:** Move personal & team tasks across `To Do`, `In Progress`, and `Completed`; refresh to verify `status` and `kanban_order` persistence; test keyboard "Move to..." select; test filters & sorting; verify read-only/unauthorized tasks cannot be dragged.
2. **Calendar:** Navigate months/year boundaries and `Today`; create a task on a selected date; drag an authorized task onto another date and refresh; verify undated tasks appear in **Undated Tasks**; verify assigned-only members cannot reschedule `due_date`.
3. **Sync & Security:** Move a task to `Completed` on Kanban → confirm `My Tasks` status and `DashboardPage` completion rate update; switch accounts and confirm zero stale data.
