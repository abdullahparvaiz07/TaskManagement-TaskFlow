# TaskFlow — Project Plan

**Course:** CS-513 Web Programming  
**Architecture:** Client-side SPA (React + Vite + Tailwind CSS) connected directly to Supabase (PostgreSQL, Auth, Realtime, RLS). No separate Express/Node backend server.

---

## Phase 1: Project Initialization *(Completed)*
- Inspect workspace and environment.
- Initialize React (JSX) with Vite.
- Install and configure Tailwind CSS v4 (`@tailwindcss/vite`).
- Install required dependencies (`@supabase/supabase-js`, `react-router-dom`, `lucide-react`, `recharts`, `dnd-kit`, `react-hook-form`, `@hookform/resolvers`, `zod`, `sonner`).
- Set up scalable, feature-based folder structure.
- Configure React Router (`/` and `*` 404 fallback).
- Configure Supabase client safely (`src/lib/supabase.js`) with graceful handling when `.env` keys are absent.
- Add `.env.example` and update `.gitignore` to exclude secrets.
- Configure Inter font, CSS variables, light/dark theme tokens (`#6366F1`, `#8B5CF6`), and `ThemeContext`.
- Create temporary verification welcome page with dark/light toggle and Sonner toast test.
- Run lint, production build, and browser verification.
- Document project in `README.md` and `PROJECT_PLAN.md`.

---

## Phase 2: Professional UI/UX Development *(Completed — Demo Mode)*
- Build reusable, accessible UI component library (`Button`, `Input`, `Textarea`, `Select`, `Checkbox`, `Badge`, `Avatar`, `Card`, `Modal`, `ConfirmDialog`, `Dropdown`, `Tooltip`, `Tabs`, `ProgressBar`, `SearchInput`, `EmptyState`, `Skeleton`, `PageHeader`).
- Replace temporary welcome page with a responsive Marketing Landing Page including an interactive React-built dashboard preview.
- Build frontend-only Demo Authentication pages (`Login`, `Register`, `Forgot Password`) validated with React Hook Form + Zod.
- Create authenticated-style `AppLayout` with collapsible desktop `Sidebar`, mobile navigation drawer, workspace switcher, breadcrumbs, global search, quick-create task modal, notifications dropdown, and 3-way `ThemeSwitcher`.
- Implement centralized mock data and shared state (`AppDataContext`) driving:
  - **Dashboard** (`/app`): derived KPIs, Recharts weekly productivity & status distribution charts, upcoming deadlines, project progress, recent activity, team overview.
  - **My Tasks** (`/app/tasks`): list/table views, search, status/priority/due-date filters, sorting, create/edit/delete/details modals.
  - **Kanban Board** (`/app/kanban`): `@dnd-kit` drag-and-drop across `To Do`, `In Progress`, and `Completed` with keyboard support.
  - **Calendar** (`/app/calendar`): responsive monthly grid, deadline/priority indicators, selected day details.
  - **Teams**, **Projects**, **Notifications**, **Analytics**, **Profile**, **Settings**, and **404**.

---

## Phase 3: Supabase Database Architecture & Security *(Completed — Migrations Ready)*
- Created versioned migrations in `supabase/migrations/` (`0001`–`0005`) covering 10 tables, 5 enums, constraints, indexes, non-recursive `SECURITY DEFINER` helpers, RLS policies, column-level privilege hardening, triggers, and secure RPCs (`create_team`, `create_team_invitation`, `accept_team_invitation`, `revoke_team_invitation`, `ensure_profile`).
- Added development-only `supabase/seed_dev.sql` and transactional `supabase/tests/security_verification.sql`.
- Documented ERD, role matrix, field mappings, and Supabase Dashboard setup in `DATABASE_SCHEMA.md`.

---

## Phase 4: Real Supabase Authentication & Profile Integration *(Completed)*
- Replaced demo authentication with real Supabase Auth (`signUp`, `signInWithPassword`, `signOut`, `resetPasswordForEmail`, `updateUser`, `exchangeCodeForSession`, `verifyOtp`).
- Added `AuthContext`, `useAuth`, `authService.js`, `profileService.js`, `ProtectedRoute`, and `PublicRoute` with open-redirect validation (`getSafeRedirectPath`) and recovery-session isolation.
- Built `VerifyEmailPage`, `AuthCallbackPage` (StrictMode-safe deduplication), `ResetPasswordPage`, and `AcceptInvitationPage` (`/invite` using `accept_team_invitation` RPC).
- Connected `public.profiles` (with `ensure_profile()` recovery) to `Sidebar`, `Topbar`, `DashboardPage`, and `ProfilePage`, and isolated demo workspace state per authenticated user.
- Documented auth flows and Supabase Dashboard settings in `AUTHENTICATION_GUIDE.md`.

---

## Phase 5: Live Dashboard Integration *(Completed)*
- Built modular read-only Supabase services (`taskService.js` with `.range()` pagination, `projectService.js`, `teamService.js` with `get_team_profiles()` RPC, `activityService.js`, `dashboardService.js`) and `dataMappers.js`.
- Built `useDashboard` hook with workspace filtering, date-range selection (`7d`, `14d`, `30d`), stale-request guards, and immediate clearing on logout/account switch.
- Upgraded `DashboardPage` with live KPIs (timezone-aware overdue & pending), Recharts completion trend (`completed_at`), status/priority/scope charts, upcoming deadlines, project progress, activity logs, team memberships, skeletons, error retry, and onboarding empty state.
- Documented architecture and testing in `DASHBOARD_INTEGRATION_GUIDE.md`.

---

## Phase 6: Real Personal Task Management *(Completed)*
- Extended `taskService.js` and `projectService.js` with RLS-scoped personal CRUD, server-side search/filters/sorting/pagination, and bulk operations.
- Added Zod schemas (`taskSchemas.js`, `projectSchemas.js`), hooks (`useTasks.js`, `useProjects.js`, `useTaskMutations.js`), and `dataEvents.js` for automatic `DashboardPage` synchronization.
- Connected `AppLayout` quick-create, `MyTasksPage`, and `ProjectsPage` to live Supabase personal tasks & personal projects while keeping demo team features clearly separated.
- Documented architecture and manual testing in `PERSONAL_TASK_MANAGEMENT_GUIDE.md`.

---

## Phase 7: Real Team Workspaces, Projects & Tasks *(Completed)*
- Implemented live team management (`teamService.js`, `useTeams.js`, `useTeamMembers.js`, `TeamsPage.jsx`) using `create_team` RPC and `get_team_profiles()` RPC with final-owner protection.
- Implemented shareable invitation management (`invitationService.js`, `useInvitations.js`, `InviteMemberModal.jsx`) via `create_team_invitation` and `revoke_team_invitation` RPCs.
- Replaced `Team (Demo)` on `ProjectsPage` and `MyTasksPage` with live Supabase team projects, team tasks, multi-assignee management (`assignmentService.js`), and live task comments (`commentService.js`).
- Added `WorkspaceContext` for real workspace switching in `Sidebar`, `Topbar`, and `AppLayout`, synchronized with `DashboardPage` via `dataEvents.js`.
- Documented architecture and testing in `TEAM_MANAGEMENT_GUIDE.md`.

---

## Phase 8: Live Kanban Board & Calendar View *(Completed)*
- Built `useKanban.js` and upgraded `KanbanPage.jsx` with live personal & team Supabase tasks, `dnd-kit` pointer/keyboard drag-and-drop, accessible quick-move controls, `kanban_order` persistence, optimistic updates with rollback, and board filters/sorting.
- Built `useCalendarTasks.js` and upgraded `CalendarPage.jsx` with visible 42-day grid range queries (`getTasksInDateRange`, `getUndatedTasks`), selected-date task creation (`defaultDueDate`), `dnd-kit` due-date rescheduling, and timezone-safe date handling.
- Synchronized Kanban and Calendar mutations with `DashboardPage`, `MyTasksPage`, and `ProjectsPage` via `dataEvents.js`.
- Documented architecture and testing in `KANBAN_CALENDAR_INTEGRATION_GUIDE.md`.

---

## Phase 9: Live Notifications, Realtime & Analytics *(Completed)*
- Built `notificationService.js`, `NotificationContext.jsx`, `useNotifications.js`, `analyticsService.js`, `useAnalytics.js`, `useUserSettings.js`, and `csvExport.js`.
- Upgraded `NotificationsPage.jsx` and `Topbar.jsx` with live Supabase notifications, Realtime `postgres_changes` updates with deduplication and fallback, unread badge (`99+` cap), server-side pagination, type/unread filters, safe task detail navigation, and in-app Deadline Alerts.
- Upgraded `AnalyticsPage.jsx` with workspace/project/assignee/trend-window filters, Creation vs. Completion Trend, Status & Priority distributions, Personal vs. Team scope breakdown, Assignee Workload, Project Analytics table, and sanitized CSV export.
- Migrated `Sidebar.jsx`, `ProfilePage.jsx`, `SettingsPage.jsx`, and `App.jsx` off mock state and deleted obsolete mock files (`AppDataContext`, `useAppData`, `mockData`, legacy `TaskFormModal`/`TaskDetailsModal`).
- Documented architecture and testing in `NOTIFICATIONS_ANALYTICS_GUIDE.md`.

---

## Phase 10: Final Testing, Security, Optimization & Deployment Preparation *(Implemented — Pending Manual DB & Browser Sign-Off)*
- Added application-level `ErrorBoundary` (`src/components/common/ErrorBoundary.jsx`), `@media (prefers-reduced-motion: reduce)` (`src/styles/index.css`), and `vercel.json` (SPA rewrites + CSP/security headers).
- Configured Rolldown vendor chunking in `vite.config.js`, reducing main entry JS from `734.05 kB` (`212.87 kB` gzip) to `66.95 kB` (`18.50 kB` gzip) with zero chunk-size warnings.
- Installed `vitest` and added 15 passing unit tests across 6 suites (`src/tests/*.test.js`), catching and fixing field-mapping bugs in `AnalyticsPage.jsx`, `useAnalytics.js`, and `NotificationsPage.jsx`.
- Created `FINAL_TESTING_REPORT.md`, `PERFORMANCE_REPORT.md`, `DEPLOYMENT_GUIDE.md`, `FINAL_PROJECT_SUMMARY.md`, and `PROJECT_DEMO_GUIDE.md`.
- Manual `supabase/tests/security_verification.sql` execution in Supabase SQL Editor and live multi-account browser verification remain pending before declaring production readiness.
- Design PostgreSQL schema in Supabase:
  - `profiles` (linked to `auth.users`)
  - `workspaces` (personal and team)
  - `workspace_members` (with roles: `owner`, `admin`, `member`, `viewer`)
  - `projects`
  - `tasks`
  - `comments`
  - `notifications`
- Enable and write **Row Level Security (RLS)** policies for every table.
- Build `AuthContext` and Supabase Auth service (sign up, sign in, sign out, session persistence).
- Build Login, Register, and Forgot Password pages using React Hook Form + Zod.
- Create `ProtectedRoute` wrapper and auth-aware redirects.

---

## Phase 3: App Shell, Workspaces & Projects
- Build responsive SaaS layout shell (collapsible sidebar, top header bar, breadcrumbs, user menu, theme toggle).
- Implement personal workspace auto-creation and team workspace management.
- Implement workspace member invitations and role-based permission checks.
- Implement project CRUD (create, edit, archive, delete) with color labels and descriptions.

---

## Phase 4: Task Management, Kanban Board & Calendar View
- Implement full task CRUD with priorities (`low`, `medium`, `high`, `urgent`), statuses (`todo`, `in_progress`, `in_review`, `done`), deadlines, and assignees.
- Build interactive Kanban board with **dnd-kit** drag-and-drop across status columns and optimistic UI updates.
- Build list/table view with filtering, search, and sorting.
- Build Calendar view for visualizing tasks by due date.

---

## Phase 5: Realtime Collaboration, Analytics & Final Polish
- Implement task comments and @mention/assignment notifications with **Supabase Realtime**.
- Build Dashboard overview with KPI cards and **Recharts** analytics (completion trend, status breakdown, priority distribution, workload by member).
- Add empty states, loading skeletons, error boundaries, and accessibility refinements.
- Final responsive audit across mobile, tablet, and desktop.
- Prepare deployment (Vercel / Netlify) and final university presentation notes.

---

## Key Architectural Decisions
1. **No Separate Backend:** Supabase provides PostgreSQL, Auth, Realtime subscriptions, and RLS directly from the browser, keeping the architecture lean and modern for a university SaaS project.
2. **Feature-Based Folder Structure:** Grouping domain logic under `src/features/` scales cleanly as auth, tasks, workspaces, and analytics grow.
3. **Tailwind CSS v4 (`@tailwindcss/vite`):** Uses native CSS-first `@theme` tokens instead of legacy JS config files, ensuring faster builds and simpler theming.
4. **Safe Supabase Client Initialization:** `src/lib/supabase.js` checks for non-placeholder env vars so the app runs cleanly during initial setup without crashing or hardcoding keys.
5. **Client-Side Security:** Only `VITE_SUPABASE_ANON_KEY` is ever exposed to the frontend; data protection relies on strict RLS policies in PostgreSQL.
