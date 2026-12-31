# TaskFlow — Live Dashboard Integration Guide (Phase 5)

This guide documents how `DashboardPage` connects to live **Supabase PostgreSQL** data under Row Level Security (RLS), while leaving unfinished workspace pages (`My Tasks`, `Kanban`, `Calendar`, `Teams`, `Projects`, `Notifications`, `Analytics`) in demo mode until Phase 6+.

---

## 1. Data Service Architecture

All dashboard database reads are separated from UI components:

- **`src/utils/dataMappers.js`**: Maps snake_case PostgreSQL columns (`owner_id`, `team_id`, `project_id`, `due_date`, `completed_at`, `created_at`, `updated_at`, `is_personal`, `kanban_order`, `task_assignees`) to camelCase frontend models.
- **`src/services/taskService.js`**: Fetches accessible `tasks` with `task_assignees(user_id)` using chunked `.range()` pagination (`1000` rows per batch) and deterministic ordering (`created_at DESC, id ASC`).
- **`src/services/projectService.js`**: Fetches accessible personal and team `projects`.
- **`src/services/teamService.js`**: Fetches authenticated user's `team_members` + `teams`, and batch-fetches teammate display info via `supabase.rpc('get_team_profiles', { p_team_id })`.
- **`src/services/activityService.js`**: Fetches the newest 20 rows from `activity_logs`.
- **`src/services/dashboardService.js`**: Orchestrates parallel `Promise.all` queries and detects expired-session errors (`PGRST301` / `401` / `JWT expired`).
- **`src/hooks/useDashboard.js`**: Manages loading/error/auth states, workspace filter, date range (`7 | 14 | 30` days), last refreshed timestamp, stale-request cancellation (`requestIdRef`), and immediate state clearing on logout or account switch.

---

## 2. Database Field Mappings

| Database Column | Frontend Field | Notes |
| --- | --- | --- |
| `owner_id` | `ownerId` | UUID |
| `team_id` | `teamId` | Nullable UUID (`null` for personal tasks) |
| `project_id` | `projectId` | Nullable UUID |
| `due_date` | `dueDate` | Nullable `YYYY-MM-DD` |
| `completed_at` | `completedAt` | Database-managed `timestamptz` |
| `created_at` / `updated_at` | `createdAt` / `updatedAt` | `timestamptz` |
| `is_personal` | `isPersonal` | `boolean` |
| `task_assignees` | `assigneeIds` | Deduplicated `string[]` |

---

## 3. Statistics & Chart Calculations (`src/utils/taskStats.js`)

- **Total Tasks:** `tasks.length` (never duplicated for multi-assignee tasks).
- **Pending Tasks:** All non-completed tasks (`status !== 'completed'`).
- **Overdue Tasks:** `Boolean(dueDate) && status !== 'completed' && dueDate < todayInUserTimezone` (computed using `Intl.DateTimeFormat` with `profile.timezone`).
- **Completion Rate:** `total > 0 ? Math.round((completed / total) * 100) : 0`.
- **Task Completion Trend:** Counts completed tasks per day over `7`, `14`, or `30` days using **`completedAt`** (`completed_at`)—never `updated_at`—and includes zero-completion days.
- **Status Distribution:** `To Do`, `In Progress`, `Completed`.
- **Priority Distribution:** `Low`, `Medium`, `High`, `Urgent`.
- **Personal vs Team:** `isPersonal === true` vs `isPersonal === false`.

---

## 4. Workspace Filtering & Security

- Workspace filter options (`All Accessible Tasks`, `Personal Workspace`, `All Team Tasks`, plus each joined team) are populated strictly from real `team_members` records.
- All queries rely on PostgreSQL RLS policies (`auth.uid()`).
- Teammate names/avatars in `Recent Activity` are loaded via `get_team_profiles(p_team_id)` RPC, which never exposes private teammate email addresses.

---

## 5. Performance & Known Limitations

- **Pagination:** `fetchAccessibleTasks()` pages through `tasks` in 1,000-row chunks so users with large datasets receive accurate totals without exceeding Supabase's default 1,000-row API cap.
- **Read-Only Phase 5:** Dashboard task creation/editing belongs to Phase 6; `DashboardPage` stays isolated from `AppDataContext` demo mutations.
- **Historical Status Snapshots:** Because the database stores current status and `completed_at` (not daily historical status snapshots), the trend chart tracks completed tasks by `completed_at`.

---

## 6. Manual Testing Checklist

1. **Empty New User:** Sign in as a new user with 0 tasks → confirm `0` across all 6 KPI cards, `0%` rate, onboarding empty state, and empty deadlines/activity.
2. **Personal & Team Tasks:** Verify personal tasks appear under `Personal Workspace` and team tasks appear under `All Team Tasks` and their specific team filter.
3. **Multi-Assignee & Null Fields:** Verify a task with 2 assignees counts as `1` total task, and tasks without `due_date` or `project_id` render cleanly without errors.
4. **Completion Trend:** Mark a task completed in Supabase (`status = 'completed'`, `completed_at = now()`) → click **Refresh** → confirm today's count increments.
5. **Account Switching & RLS:** Switch between two accounts → confirm previous user's dashboard clears immediately and User B never sees User A's personal tasks.
6. **Network Failure / Retry:** Disconnect network → click **Refresh** → confirm error alert & **Retry** button recover cleanly once reconnected.
