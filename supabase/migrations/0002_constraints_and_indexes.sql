-- ============================================================================
-- Migration 0002: Check Constraints, Unique Constraints, and Indexes
-- TaskFlow Phase 3 — Supabase Database Architecture
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- profiles constraints
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_full_name_length CHECK (char_length(trim(full_name)) BETWEEN 1 AND 120),
  ADD CONSTRAINT profiles_email_normalized CHECK (email = lower(trim(email)));

-- ----------------------------------------------------------------------------
-- teams constraints
-- ----------------------------------------------------------------------------
ALTER TABLE public.teams
  ADD CONSTRAINT teams_name_length CHECK (char_length(trim(name)) BETWEEN 2 AND 100),
  ADD CONSTRAINT teams_description_length CHECK (char_length(description) <= 1000);

-- ----------------------------------------------------------------------------
-- team_invitations constraints
-- ----------------------------------------------------------------------------
ALTER TABLE public.team_invitations
  ADD CONSTRAINT team_invitations_role_check CHECK (role IN ('admin', 'member')),
  ADD CONSTRAINT team_invitations_email_normalized CHECK (invited_email = lower(trim(invited_email)));

-- Only one pending invitation per email per team at a time
CREATE UNIQUE INDEX IF NOT EXISTS idx_team_invitations_pending_unique
  ON public.team_invitations (team_id, invited_email)
  WHERE status = 'pending';

-- ----------------------------------------------------------------------------
-- projects constraints
-- ----------------------------------------------------------------------------
ALTER TABLE public.projects
  ADD CONSTRAINT projects_name_length CHECK (char_length(trim(name)) BETWEEN 2 AND 120),
  ADD CONSTRAINT projects_description_length CHECK (char_length(description) <= 2000),
  ADD CONSTRAINT projects_scope_check CHECK (
    (is_personal = true AND team_id IS NULL AND owner_id IS NOT NULL) OR
    (is_personal = false AND team_id IS NOT NULL)
  );

-- ----------------------------------------------------------------------------
-- tasks constraints
-- ----------------------------------------------------------------------------
ALTER TABLE public.tasks
  ADD CONSTRAINT tasks_title_length CHECK (char_length(trim(title)) BETWEEN 1 AND 200),
  ADD CONSTRAINT tasks_description_length CHECK (char_length(description) <= 5000),
  ADD CONSTRAINT tasks_kanban_order_non_negative CHECK (kanban_order >= 0),
  ADD CONSTRAINT tasks_scope_check CHECK (
    (is_personal = true AND team_id IS NULL) OR
    (is_personal = false AND team_id IS NOT NULL)
  );

-- ----------------------------------------------------------------------------
-- comments constraints
-- ----------------------------------------------------------------------------
ALTER TABLE public.comments
  ADD CONSTRAINT comments_body_length CHECK (char_length(trim(body)) BETWEEN 1 AND 4000);

-- ----------------------------------------------------------------------------
-- Performance Indexes
-- ----------------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_team_members_user_id ON public.team_members (user_id);
CREATE INDEX IF NOT EXISTS idx_team_members_team_role ON public.team_members (team_id, role);

CREATE INDEX IF NOT EXISTS idx_team_invitations_email ON public.team_invitations (invited_email);
CREATE INDEX IF NOT EXISTS idx_team_invitations_team_status ON public.team_invitations (team_id, status);

CREATE INDEX IF NOT EXISTS idx_projects_team_id ON public.projects (team_id) WHERE team_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_projects_owner_personal ON public.projects (owner_id) WHERE is_personal = true;

CREATE INDEX IF NOT EXISTS idx_tasks_owner_personal ON public.tasks (owner_id, status) WHERE is_personal = true;
CREATE INDEX IF NOT EXISTS idx_tasks_team_status_order ON public.tasks (team_id, status, kanban_order) WHERE is_personal = false;
CREATE INDEX IF NOT EXISTS idx_tasks_project_id ON public.tasks (project_id) WHERE project_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON public.tasks (due_date) WHERE due_date IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_task_assignees_user_id ON public.task_assignees (user_id);
CREATE INDEX IF NOT EXISTS idx_task_assignees_task_id ON public.task_assignees (task_id);

CREATE INDEX IF NOT EXISTS idx_comments_task_created ON public.comments (task_id, created_at);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread ON public.notifications (user_id, is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_activity_logs_team_created ON public.activity_logs (team_id, created_at DESC) WHERE team_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_activity_logs_actor_personal ON public.activity_logs (actor_id, created_at DESC) WHERE team_id IS NULL;

COMMIT;
