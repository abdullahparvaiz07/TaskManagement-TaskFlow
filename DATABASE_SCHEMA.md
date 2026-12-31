# TaskFlow — Database Schema & Security Architecture

This document describes the PostgreSQL database schema, Row Level Security (RLS) policies, triggers, and RPC functions implemented in `supabase/migrations/` for **TaskFlow**.

---

## 1. Entity Relationship Diagram

```mermaid
erDiagram
    PROFILES ||--o{ TEAMS : "creates"
    PROFILES ||--o{ TEAM_MEMBERS : "joins"
    TEAMS ||--o{ TEAM_MEMBERS : "has"
    TEAMS ||--o{ TEAM_INVITATIONS : "issues"
    PROFILES ||--o{ TEAM_INVITATIONS : "sends"
    PROFILES ||--o{ PROJECTS : "owns"
    TEAMS ||--o{ PROJECTS : "contains"
    PROFILES ||--o{ TASKS : "owns"
    TEAMS ||--o{ TASKS : "scopes"
    PROJECTS ||--o{ TASKS : "groups"
    TASKS ||--o{ TASK_ASSIGNEES : "assigned_to"
    PROFILES ||--o{ TASK_ASSIGNEES : "receives"
    TASKS ||--o{ COMMENTS : "has"
    PROFILES ||--o{ COMMENTS : "authors"
    PROFILES ||--o{ NOTIFICATIONS : "receives"
    TASKS ||--o{ NOTIFICATIONS : "triggers"
    TEAMS ||--o{ ACTIVITY_LOGS : "records"
    TASKS ||--o{ ACTIVITY_LOGS : "tracks"
    PROFILES ||--o{ ACTIVITY_LOGS : "performs"

    PROFILES {
        uuid id PK "FK -> auth.users.id"
        text full_name
        text email UK
        text role_title
        text avatar_color
        text timezone
        timestamptz created_at
        timestamptz updated_at
    }

    TEAMS {
        uuid id PK
        text name
        text description
        uuid created_by FK
        timestamptz created_at
        timestamptz updated_at
    }

    TEAM_MEMBERS {
        uuid id PK
        uuid team_id FK
        uuid user_id FK
        team_role role
        timestamptz joined_at
    }

    TEAM_INVITATIONS {
        uuid id PK
        uuid team_id FK
        text invited_email
        team_role role
        text token_hash UK
        uuid invited_by FK
        invitation_status status
        timestamptz expires_at
        timestamptz accepted_at
        timestamptz created_at
    }

    PROJECTS {
        uuid id PK
        boolean is_personal
        uuid owner_id FK
        uuid team_id FK
        text name
        text description
        project_status status
        text color
        date deadline
        timestamptz created_at
        timestamptz updated_at
    }

    TASKS {
        uuid id PK
        text title
        text description
        task_status status
        task_priority priority
        boolean is_personal
        uuid owner_id FK
        uuid team_id FK
        uuid project_id FK
        date due_date
        timestamptz completed_at
        integer kanban_order
        timestamptz created_at
        timestamptz updated_at
    }

    TASK_ASSIGNEES {
        uuid id PK
        uuid task_id FK
        uuid user_id FK
        uuid assigned_by FK
        timestamptz assigned_at
    }

    COMMENTS {
        uuid id PK
        uuid task_id FK
        uuid author_id FK
        text body
        timestamptz created_at
        timestamptz updated_at
    }

    NOTIFICATIONS {
        uuid id PK
        uuid user_id FK
        text title
        text message
        text type
        uuid related_task_id FK
        boolean is_read
        timestamptz created_at
    }

    ACTIVITY_LOGS {
        uuid id PK
        uuid actor_id FK
        uuid team_id FK
        uuid task_id FK
        text action
        text target
        timestamptz created_at
    }
```

---

## 2. Custom Enums & Table Definitions

### Custom Enums
- `public.team_role`: `'owner'`, `'admin'`, `'member'`
- `public.task_status`: `'todo'`, `'in_progress'`, `'completed'`
- `public.task_priority`: `'low'`, `'medium'`, `'high'`, `'urgent'`
- `public.project_status`: `'planning'`, `'in_progress'`, `'completed'`
- `public.invitation_status`: `'pending'`, `'accepted'`, `'revoked'`, `'expired'`

### Table Summary
1. **`profiles`**: 1:1 extension of `auth.users` (`ON DELETE CASCADE`). Stores display name, normalized email, role title, avatar color, and timezone. Protected fields (`id`, `email`, `created_at`) cannot be modified by clients.
2. **`teams`**: Collaborative team workspaces. Created atomically via `create_team()`. `created_by` uses `ON DELETE SET NULL` so teams survive if the original creator deletes their account (assuming another owner exists).
3. **`team_members`**: Join table (`UNIQUE(team_id, user_id)`) storing each member's `team_role`. Protected by `trg_guard_team_member_changes` against privilege escalation and final-owner removal.
4. **`team_invitations`**: Stores `token_hash` (SHA-256) and normalized `invited_email`. Direct writes are revoked; `token_hash` is excluded from `SELECT` privileges.
5. **`projects`**: Supports both private personal projects (`is_personal = true, team_id IS NULL, owner_id NOT NULL`) and team projects (`is_personal = false, team_id NOT NULL`).
6. **`tasks`**: Unified personal & team task table.
   - `project_id` uses `REFERENCES public.projects(id) ON DELETE SET NULL` so deleting a project **only** clears `project_id` while preserving `team_id` and `owner_id`.
   - `trg_validate_task_project_scope` enforces at the database level that personal tasks only reference personal projects owned by the same user, and team tasks only reference projects belonging to the same team.
   - Overdue status is **not stored**; it is derived as `due_date < current_date AND status <> 'completed'`.
7. **`task_assignees`**: Join table (`UNIQUE(task_id, user_id)`) supporting single or multiple assignees. `trg_validate_task_assignee` blocks assigning personal tasks to other users and blocks cross-team assignments.
8. **`comments`**: Task discussions accessible only to users who can access the parent task (`can_access_task(task_id)`).
9. **`notifications`**: User-scoped alerts (`user_id = auth.uid()`). Clients only have `SELECT` and `UPDATE (is_read)` privileges—forging or altering notification content is impossible.
10. **`activity_logs`**: Audit trail for personal (`team_id IS NULL`) and team (`team_id NOT NULL`) actions. Read-only for clients; written only by trusted triggers/RPCs.

---

## 3. Role Permission Matrix

| Capability | `owner` | `admin` | `member` | Non-Member |
| --- | :---: | :---: | :---: | :---: |
| View team, projects, tasks, comments | Yes | Yes | Yes | No |
| Update team details | Yes | Yes | No | No |
| Delete team | Yes | No | No | No |
| Invite members (`member`) / revoke invites | Yes | Yes | No | No |
| Invite `admin` / promote to `admin` or `owner` | Yes | **No** | **No** | No |
| Modify or remove an `owner` | Self (if not final) | **No** | **No** | No |
| Create / update / delete team projects | Yes | Yes | No | No |
| Create team tasks | Yes | Yes | Yes | No |
| Edit all fields / delete team tasks | Yes | Yes | Creator only | No |
| Update `status` & `kanban_order` on assigned task | Yes | Yes | Yes (assigned) | No |
| Assign/unassign team members | Yes | Yes | No | No |

---

## 4. Non-Recursive RLS & Security Helper Functions

To prevent infinite recursion (`42P17`) when querying `team_members` inside RLS policies, `0003_helper_functions.sql` defines `SECURITY DEFINER` helpers with `SET search_path = ''` and `REVOKE ALL ... FROM PUBLIC; GRANT EXECUTE ... TO authenticated;`:

- `public.is_team_member(p_team_id uuid)`
- `public.get_team_role(p_team_id uuid)`
- `public.has_team_role(p_team_id uuid, p_roles public.team_role[])`
- `public.shares_team_with(p_user_id uuid)`
- `public.get_team_profiles(p_team_id uuid)` (returns only `id`, `full_name`, `role_title`, `avatar_color` for teammates—never exposes private `email` or `timezone`)
- `public.can_access_task(p_task_id uuid)`
- `public.is_task_assignee(p_task_id uuid)`

All 10 tables have `ENABLE ROW LEVEL SECURITY` and explicit `REVOKE ALL ON TABLE ... FROM anon, authenticated` (scoped strictly to TaskFlow-owned tables) before granting minimal required table/column privileges. `profiles` `SELECT` is restricted strictly to `id = auth.uid()`.

---

## 5. RPCs & Triggers Summary

### Secure RPCs
- `public.ensure_profile()` — Safe recovery/backfill for authenticated users missing a `profiles` row.
- `public.create_team(p_name, p_description)` — Atomically creates a team and inserts the caller as `owner`.
- `public.create_team_invitation(p_team_id, p_invited_email, p_role, p_expires_in_days)` — Generates a 32-byte random token via `pgcrypto`, stores its SHA-256 `token_hash`, and returns the plaintext token **once** to the creator. *(Frontend email/link delivery will be wired in Phase 4+.)*
- `public.accept_team_invitation(p_token)` — Locks the invitation row `FOR UPDATE`, verifies `auth.uid()` and confirmed email in `auth.users`, checks expiration & single-use, adds membership, and marks `accepted`.
- `public.revoke_team_invitation(p_invitation_id)` — Allows owners/admins to revoke pending invitations.

### Triggers
- `trg_profiles_updated_at`, `trg_teams_updated_at`, `trg_projects_updated_at`, `trg_tasks_updated_at`, `trg_comments_updated_at`
- `on_auth_user_created` (`handle_new_user`) — Creates `profiles` row on signup without silently swallowing missing-email errors.
- `trg_guard_profile_update` — Blocks client updates to `id`, `email`, `created_at`.
- `trg_guard_team_member_changes` — Serializes concurrent membership updates (`FOR UPDATE` on `teams`), blocks role escalation, blocks admin actions on owners, and prevents removing the final owner (while allowing cascading `DELETE FROM teams`).
- `trg_cleanup_removed_member_assignments` — Removes a departing member's `task_assignees` rows for that team's tasks.
- `trg_guard_project_update` — Keeps `is_personal`, `owner_id`, and `team_id` immutable.
- `trg_validate_task_project_scope` — Enforces same-user personal project and same-team project rules.
- `trg_guard_and_timestamp_task` — Protects immutable task fields, restricts assigned-only members to `status`/`kanban_order`, and manages `completed_at`.
- `trg_validate_task_assignee` — Enforces personal and team assignment boundaries.
- `trg_notify_task_assigned` & `trg_log_task_activity` — Generates assignment notifications and activity logs.

---

## 6. Frontend-to-Database Field Mapping

| Frontend Mock Field (`mockData.js`) | PostgreSQL Column | Notes |
| --- | --- | --- |
| `user.id` / `user.name` / `user.role` | `profiles.id` / `full_name` / `role_title` | `profiles.id` matches `auth.users.id` |
| `workspaceId` (`ws-personal` / `ws-team`) | `tasks.is_personal` + `tasks.team_id` | `is_personal = true` replaces `ws-personal` |
| `task.assigneeId` | `task_assignees.user_id` | Join table supports multiple assignees |
| `task.status` (`todo`, `in_progress`, `completed`) | `tasks.status` | Exact match |
| `task.priority` (`low`, `medium`, `high`, `urgent`) | `tasks.priority` | Exact match |
| `task.dueDate` | `tasks.due_date` | `date` (`YYYY-MM-DD`) |
| `notification.read` | `notifications.is_read` | Client can only update `is_read` |

---

## 7. Applying Migrations via Supabase Dashboard

1. Open your Supabase project → **SQL Editor**.
2. Run each migration file **in exact order**:
   1. `supabase/migrations/0001_types_and_tables.sql`
   2. `supabase/migrations/0002_constraints_and_indexes.sql`
   3. `supabase/migrations/0003_helper_functions.sql`
   4. `supabase/migrations/0004_rls_policies.sql`
   5. `supabase/migrations/0005_triggers_and_rpc.sql`
3. *(Optional, Dev Only)* After creating test users in **Authentication → Users**, run `supabase/seed_dev.sql` to populate sample personal & team records.
4. To verify security rules against a local/test Postgres instance, run `supabase/tests/security_verification.sql` (wrapped in `BEGIN ... ROLLBACK` so it leaves no test artifacts).

### Post-Migration Verification Queries

Run these read-only queries in the Supabase SQL Editor after executing `0001`–`0005`:

```sql
-- 1. Confirm all 10 tables exist with RLS enabled
SELECT tablename, rowsecurity
FROM pg_tables
WHERE schemaname = 'public'
ORDER BY tablename;

-- 2. Confirm all RLS policies exist
SELECT tablename, policyname, cmd
FROM pg_policies
WHERE schemaname = 'public'
ORDER BY tablename, policyname;

-- 3. Confirm helper functions & RPCs exist
SELECT routine_name, security_type
FROM information_schema.routines
WHERE routine_schema = 'public'
ORDER BY routine_name;

-- 4. Confirm triggers exist
SELECT event_object_table, trigger_name, event_manipulation
FROM information_schema.triggers
WHERE trigger_schema = 'public'
ORDER BY event_object_table, trigger_name;
```

---

## 8. Account Deletion & Known Limitations

- **Team Owner Account Deletion:** Because `team_members.user_id` references `profiles(id) ON DELETE CASCADE` and `trg_guard_team_member_changes` blocks deleting the final `owner` of an existing team, a solo team owner must either transfer ownership to another member or delete the team before deleting their auth account.
- **Email Delivery:** `create_team_invitation` returns the one-time plaintext token to the caller; sending invitation emails/links will be integrated in Phase 4+.
- **Verification Status:** In Phase 3, SQL migrations and `security_verification.sql` are authored and ready for execution; they have **not** been executed against a remote Supabase database yet.
