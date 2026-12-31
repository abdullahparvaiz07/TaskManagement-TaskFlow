-- ============================================================================
-- Migration 0004: Row Level Security (RLS) Policies & Table Privileges
-- TaskFlow Phase 3 — Supabase Database Architecture
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- Enable RLS on ALL application tables
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.team_invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.task_assignees ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- ----------------------------------------------------------------------------
-- Harden Table & Column Privileges (Defense-in-Depth alongside RLS)
-- Scoped explicitly to TaskFlow-owned tables only
-- ----------------------------------------------------------------------------
REVOKE ALL ON TABLE
  public.profiles,
  public.teams,
  public.team_members,
  public.team_invitations,
  public.projects,
  public.tasks,
  public.task_assignees,
  public.comments,
  public.notifications,
  public.activity_logs
FROM anon, authenticated;

-- profiles: authenticated users can read permitted profiles and update own non-protected fields
GRANT SELECT, UPDATE ON public.profiles TO authenticated;

-- teams: creation is enforced via atomic create_team() RPC
GRANT SELECT, UPDATE, DELETE ON public.teams TO authenticated;

-- team_members: owners/admins manage memberships (trigger guards prevent escalation/final-owner removal)
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_members TO authenticated;

-- team_invitations: all mutations go through secure RPCs; token_hash is never selectable
GRANT SELECT (id, team_id, invited_email, role, invited_by, status, expires_at, accepted_at, created_at)
  ON public.team_invitations TO authenticated;

-- projects & tasks & task_assignees & comments: full authenticated CRUD governed by RLS + triggers
GRANT SELECT, INSERT, UPDATE, DELETE ON public.projects TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.tasks TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.task_assignees TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.comments TO authenticated;

-- notifications: users can only read and update is_read on their own rows; no client INSERT/DELETE
GRANT SELECT ON public.notifications TO authenticated;
GRANT UPDATE (is_read) ON public.notifications TO authenticated;

-- activity_logs: read-only for clients; written only by trusted database triggers/RPCs
GRANT SELECT ON public.activity_logs TO authenticated;

-- ============================================================================
-- 1. profiles policies (strictly private to owner; teammates use get_team_profiles())
-- ============================================================================
CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT TO authenticated
  USING (id = auth.uid());

CREATE POLICY profiles_update_own
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());

-- ============================================================================
-- 2. teams policies
-- ============================================================================
CREATE POLICY teams_select_members
  ON public.teams FOR SELECT TO authenticated
  USING (public.is_team_member(id));

CREATE POLICY teams_update_owner_or_admin
  ON public.teams FOR UPDATE TO authenticated
  USING (public.has_team_role(id, ARRAY['owner', 'admin']::public.team_role[]))
  WITH CHECK (public.has_team_role(id, ARRAY['owner', 'admin']::public.team_role[]));

CREATE POLICY teams_delete_owner_only
  ON public.teams FOR DELETE TO authenticated
  USING (public.has_team_role(id, ARRAY['owner']::public.team_role[]));

-- ============================================================================
-- 3. team_members policies (non-recursive via helper functions)
-- ============================================================================
CREATE POLICY team_members_select_members
  ON public.team_members FOR SELECT TO authenticated
  USING (public.is_team_member(team_id));

CREATE POLICY team_members_insert_owner_or_admin
  ON public.team_members FOR INSERT TO authenticated
  WITH CHECK (public.has_team_role(team_id, ARRAY['owner', 'admin']::public.team_role[]));

CREATE POLICY team_members_update_owner_or_admin
  ON public.team_members FOR UPDATE TO authenticated
  USING (public.has_team_role(team_id, ARRAY['owner', 'admin']::public.team_role[]))
  WITH CHECK (public.has_team_role(team_id, ARRAY['owner', 'admin']::public.team_role[]));

CREATE POLICY team_members_delete_owner_admin_or_self
  ON public.team_members FOR DELETE TO authenticated
  USING (
    user_id = auth.uid()
    OR public.has_team_role(team_id, ARRAY['owner', 'admin']::public.team_role[])
  );

-- ============================================================================
-- 4. team_invitations policies (read-only for team owners/admins; writes via RPC)
-- ============================================================================
CREATE POLICY team_invitations_select_owner_or_admin
  ON public.team_invitations FOR SELECT TO authenticated
  USING (public.has_team_role(team_id, ARRAY['owner', 'admin']::public.team_role[]));

-- ============================================================================
-- 5. projects policies (personal projects private; team projects for team)
-- ============================================================================
CREATE POLICY projects_select_scoped
  ON public.projects FOR SELECT TO authenticated
  USING (
    (is_personal = true AND owner_id = auth.uid())
    OR (is_personal = false AND public.is_team_member(team_id))
  );

CREATE POLICY projects_insert_scoped
  ON public.projects FOR INSERT TO authenticated
  WITH CHECK (
    (is_personal = true AND team_id IS NULL AND owner_id = auth.uid())
    OR (
      is_personal = false
      AND team_id IS NOT NULL
      AND owner_id = auth.uid()
      AND public.has_team_role(team_id, ARRAY['owner', 'admin']::public.team_role[])
    )
  );

CREATE POLICY projects_update_scoped
  ON public.projects FOR UPDATE TO authenticated
  USING (
    (is_personal = true AND owner_id = auth.uid())
    OR (is_personal = false AND public.has_team_role(team_id, ARRAY['owner', 'admin']::public.team_role[]))
  )
  WITH CHECK (
    (is_personal = true AND owner_id = auth.uid() AND team_id IS NULL)
    OR (
      is_personal = false
      AND team_id IS NOT NULL
      AND public.has_team_role(team_id, ARRAY['owner', 'admin']::public.team_role[])
    )
  );

CREATE POLICY projects_delete_scoped
  ON public.projects FOR DELETE TO authenticated
  USING (
    (is_personal = true AND owner_id = auth.uid())
    OR (is_personal = false AND public.has_team_role(team_id, ARRAY['owner', 'admin']::public.team_role[]))
  );

-- ============================================================================
-- 6. tasks policies
-- ============================================================================
CREATE POLICY tasks_select_scoped
  ON public.tasks FOR SELECT TO authenticated
  USING (
    (is_personal = true AND owner_id = auth.uid())
    OR (is_personal = false AND public.is_team_member(team_id))
  );

CREATE POLICY tasks_insert_scoped
  ON public.tasks FOR INSERT TO authenticated
  WITH CHECK (
    owner_id = auth.uid()
    AND (
      (is_personal = true AND team_id IS NULL)
      OR (is_personal = false AND public.is_team_member(team_id))
    )
  );

CREATE POLICY tasks_update_scoped
  ON public.tasks FOR UPDATE TO authenticated
  USING (
    (is_personal = true AND owner_id = auth.uid())
    OR (
      is_personal = false
      AND (
        public.has_team_role(team_id, ARRAY['owner', 'admin']::public.team_role[])
        OR (owner_id = auth.uid() AND public.is_team_member(team_id))
        OR (public.is_task_assignee(id) AND public.is_team_member(team_id))
      )
    )
  )
  WITH CHECK (
    (is_personal = true AND owner_id = auth.uid() AND team_id IS NULL)
    OR (is_personal = false AND public.is_team_member(team_id))
  );

CREATE POLICY tasks_delete_scoped
  ON public.tasks FOR DELETE TO authenticated
  USING (
    (is_personal = true AND owner_id = auth.uid())
    OR (
      is_personal = false
      AND (
        public.has_team_role(team_id, ARRAY['owner', 'admin']::public.team_role[])
        OR (owner_id = auth.uid() AND public.is_team_member(team_id))
      )
    )
  );

-- ============================================================================
-- 7. task_assignees policies
-- ============================================================================
CREATE POLICY task_assignees_select_accessible
  ON public.task_assignees FOR SELECT TO authenticated
  USING (public.can_access_task(task_id));

CREATE POLICY task_assignees_insert_authorized
  ON public.task_assignees FOR INSERT TO authenticated
  WITH CHECK (
    assigned_by = auth.uid()
    AND EXISTS (
      SELECT 1
      FROM public.tasks t
      WHERE t.id = task_id
        AND (
          (t.is_personal = true AND t.owner_id = auth.uid() AND user_id = auth.uid())
          OR (
            t.is_personal = false
            AND public.has_team_role(t.team_id, ARRAY['owner', 'admin']::public.team_role[])
          )
        )
    )
  );

CREATE POLICY task_assignees_delete_authorized
  ON public.task_assignees FOR DELETE TO authenticated
  USING (
    EXISTS (
      SELECT 1
      FROM public.tasks t
      WHERE t.id = task_id
        AND (
          (t.is_personal = true AND t.owner_id = auth.uid())
          OR (
            t.is_personal = false
            AND public.has_team_role(t.team_id, ARRAY['owner', 'admin']::public.team_role[])
          )
        )
    )
  );

-- ============================================================================
-- 8. comments policies
-- ============================================================================
CREATE POLICY comments_select_accessible
  ON public.comments FOR SELECT TO authenticated
  USING (public.can_access_task(task_id));

CREATE POLICY comments_insert_accessible
  ON public.comments FOR INSERT TO authenticated
  WITH CHECK (
    author_id = auth.uid()
    AND public.can_access_task(task_id)
  );

CREATE POLICY comments_update_own
  ON public.comments FOR UPDATE TO authenticated
  USING (author_id = auth.uid() AND public.can_access_task(task_id))
  WITH CHECK (author_id = auth.uid() AND public.can_access_task(task_id));

CREATE POLICY comments_delete_own_or_admin
  ON public.comments FOR DELETE TO authenticated
  USING (
    public.can_access_task(task_id)
    AND (
      author_id = auth.uid()
      OR EXISTS (
        SELECT 1
        FROM public.tasks t
        WHERE t.id = task_id
          AND t.is_personal = false
          AND public.has_team_role(t.team_id, ARRAY['owner', 'admin']::public.team_role[])
      )
    )
  );

-- ============================================================================
-- 9. notifications policies
-- ============================================================================
CREATE POLICY notifications_select_own
  ON public.notifications FOR SELECT TO authenticated
  USING (user_id = auth.uid());

CREATE POLICY notifications_update_own_read_status
  ON public.notifications FOR UPDATE TO authenticated
  USING (user_id = auth.uid())
  WITH CHECK (user_id = auth.uid());

-- ============================================================================
-- 10. activity_logs policies
-- ============================================================================
CREATE POLICY activity_logs_select_scoped
  ON public.activity_logs FOR SELECT TO authenticated
  USING (
    (team_id IS NULL AND actor_id = auth.uid())
    OR (team_id IS NOT NULL AND public.is_team_member(team_id))
  );

COMMIT;
