# TaskFlow — Personal Task Management Guide (Phase 6)

This guide documents TaskFlow's live **Personal Task** and **Personal Project** CRUD architecture backed by Supabase PostgreSQL and Row Level Security (RLS).

---

## 1. Service & Hook Architecture

- **`src/services/taskService.js`**:
  - `getPersonalTasks({ userId, search, status, priority, dueFilter, projectId, sortBy, page, pageSize, timeZone })`: Server-side search (`ilike` on `title`/`description`), combined filters, sorting, exact count, and `.range()` pagination.
  - `getPersonalTaskById(userId, taskId)`
  - `createPersonalTask(userId, payload)`: Explicitly sets `is_personal: true`, `team_id: null`, `owner_id: userId` (never trusts form-supplied ownership).
  - `updatePersonalTask(userId, taskId, updates)`: Whitelists only `title`, `description`, `status`, `priority`, `due_date`, `project_id`.
  - `deletePersonalTask(userId, taskId)`, `completePersonalTask(userId, taskId)`, `reopenPersonalTask(userId, taskId)`.
  - `bulkUpdatePersonalTasks(userId, taskIds, updates)` & `bulkDeletePersonalTasks(userId, taskIds)`: Operate strictly on explicitly selected `taskIds`, returning `{ succeededIds, failedIds }`.
- **`src/services/projectService.js`**:
  - `getPersonalProjects(userId)`, `getPersonalProjectById(userId, projectId)`, `createPersonalProject(userId, payload)`, `updatePersonalProject(userId, projectId, updates)`, `deletePersonalProject(userId, projectId)`.
- **Hooks:**
  - `src/hooks/useTasks.js`: Debounced search (300ms), filter/sort/pagination state, stale-request cancellation, and automatic refresh via `src/utils/dataEvents.js`.
  - `src/hooks/useProjects.js`: Personal project list & CRUD mutations.
  - `src/hooks/useTaskMutations.js`: Task CRUD + bulk actions with duplicate-submission guards and Sonner feedback.

---

## 2. Database Field Mappings & Status Transitions

- **Task Fields:** `title`, `description`, `status` (`todo | in_progress | completed`), `priority` (`low | medium | high | urgent`), `due_date` (`dueDate`), `project_id` (`projectId`), `completed_at` (`completedAt`), `created_at` (`createdAt`), `updated_at` (`updatedAt`).
- **Database-Managed Timestamps:** `completed_at` is managed exclusively by PostgreSQL trigger `trg_guard_and_timestamp_task`—the frontend never writes `completed_at` or `created_at` directly.
- **Project Deletion:** Deleting a personal project triggers PostgreSQL `ON DELETE SET NULL` on `tasks.project_id`, preserving all associated personal tasks and their `owner_id`.

---

## 3. Search, Filtering, Sorting & Pagination

- **Search:** Case-insensitive `ilike` on `title` and `description` (300ms debounced).
- **Combinable Filters:** `status`, `priority`, `dueFilter` (`overdue`, `today`, `upcoming`, `no_due_date` using `getTodayInTimezone(profile.timezone)`), and `projectId` (`all`, `none`, or specific personal project UUID).
- **Sorting:** `newest`, `oldest`, `due_date`, `priority` (`task_priority` enum `DESC` orders `urgent → high → medium → low`), `title`, and `updated`.
- **Pagination:** Server-side `.range(from, to)` with `count: 'exact'` (`pageSize = 20`).

---

## 4. Dashboard Synchronization & Mock Isolation

- Every personal task or project mutation invokes `notifyPersonalDataChanged()` (`src/utils/dataEvents.js`), triggering `useTasks`, `useProjects`, and `useDashboard` to refetch live Supabase data automatically.
- `MyTasksPage` and `ProjectsPage` default to **Personal (Live)** and separate unfinished team features under **Team (Demo)** tabs—never mixing real and fictional records.

---

## 5. Security Considerations & Known Limitations

- Every personal query/mutation filters by `is_personal = true`, `team_id IS NULL`, and `owner_id = userId`, reinforced by PostgreSQL RLS and `trg_validate_task_project_scope`.
- Bulk operations run as single filtered `.in('id', uniqueIds)` PostgREST statements and report `succeededIds` vs `failedIds` accurately.
- **Known Limitations:** Team tasks/projects (`Phase 7`), Kanban/Calendar (`Phase 8`), and Notifications/Analytics (`Phase 9`) remain in demo mode.

---

## 6. Manual Testing Checklist

1. **Task CRUD:** Create personal tasks (with/without due date, with/without project, across all 4 priorities), edit fields, complete & reopen (verify `completed_at`), delete permanently, and refresh browser to confirm persistence.
2. **Personal Projects:** Create, edit, link tasks, move tasks between projects, and delete a project—confirming linked tasks remain with `No project`.
3. **Filters, Sort & Pagination:** Combine search + status + priority + due date + project filters; verify all 6 sort modes and multi-page pagination.
4. **Bulk Actions & Dashboard Sync:** Select tasks, bulk-update status/priority, bulk-delete, and verify `DashboardPage` KPIs, charts, deadlines, and activity logs reflect every change.
5. **Security & Account Switch:** Switch between two accounts and verify zero cross-account task/project visibility.
