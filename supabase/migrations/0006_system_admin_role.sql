-- ============================================================================
-- Migration 0006: System Administrator Role & RLS Authorization
-- TaskFlow — Secure System-Wide Admin Access
--
-- SECURITY NOTES:
--   1. No admin email address or password is ever stored in this migration.
--   2. `profiles.is_system_admin` defaults to `false` and CANNOT be modified
--      by `authenticated` or `anon` clients (blocked by database trigger).
--   3. System admins must be promoted exclusively via a privileged database
--      session (e.g. Supabase SQL Editor running as postgres/service_role):
--        UPDATE public.profiles
--        SET is_system_admin = true
--        WHERE lower(email) = '<admin-email>';
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Add is_system_admin flag to public.profiles
-- ----------------------------------------------------------------------------
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_system_admin boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS idx_profiles_is_system_admin
  ON public.profiles (id)
  WHERE is_system_admin = true;

-- ----------------------------------------------------------------------------
-- 2. Non-recursive SECURITY DEFINER helper for System Admin checks
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_system_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.profiles p
      WHERE p.id = auth.uid()
        AND p.is_system_admin = true
    );
$$;

REVOKE ALL ON FUNCTION public.is_system_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_system_admin() TO authenticated;

-- ----------------------------------------------------------------------------
-- 3. Strengthen profile protection triggers so clients can NEVER flip
--    is_system_admin (even if compromised)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_profile_insert_admin()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') AND NEW.is_system_admin IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'Cannot assign system administrator privileges from client requests'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_guard_profile_insert_admin ON public.profiles;
CREATE TRIGGER trg_guard_profile_insert_admin
  BEFORE INSERT ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_insert_admin();

CREATE OR REPLACE FUNCTION public.guard_profile_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.created_at IS DISTINCT FROM OLD.created_at
       OR NEW.is_system_admin IS DISTINCT FROM OLD.is_system_admin THEN
      RAISE EXCEPTION 'Protected profile fields cannot be modified'
        USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- ----------------------------------------------------------------------------
-- 4. Update existing helper functions & triggers to honor System Admins
--    while keeping all normal-user isolation and data integrity guards intact
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_access_task(p_task_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND (
      public.is_system_admin()
      OR EXISTS (
        SELECT 1
        FROM public.tasks t
        WHERE t.id = p_task_id
          AND (
            (t.is_personal = true AND t.owner_id = auth.uid())
            OR (t.is_personal = false AND public.is_team_member(t.team_id))
          )
      )
    );
$$;

CREATE OR REPLACE FUNCTION public.get_team_profiles(p_team_id uuid)
RETURNS TABLE (
  id uuid,
  full_name text,
  role_title text,
  avatar_color text
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT p.id, p.full_name, p.role_title, p.avatar_color
  FROM public.team_members tm
  JOIN public.profiles p ON p.id = tm.user_id
  WHERE tm.team_id = p_team_id
    AND (
      public.is_team_member(p_team_id)
      OR public.is_system_admin()
    );
$$;

CREATE OR REPLACE FUNCTION public.guard_team_member_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_is_sys_admin boolean := false;
  v_actor_role public.team_role;
  v_owner_count integer;
  v_team_exists boolean;
BEGIN
  -- Allow cascading deletes when the parent team itself has been deleted
  IF TG_OP = 'DELETE' THEN
    SELECT EXISTS(SELECT 1 FROM public.teams t WHERE t.id = OLD.team_id) INTO v_team_exists;
    IF NOT v_team_exists THEN
      RETURN OLD;
    END IF;
  END IF;

  -- Lock the team row to serialize concurrent membership changes
  PERFORM 1 FROM public.teams t WHERE t.id = COALESCE(NEW.team_id, OLD.team_id) FOR UPDATE;

  IF current_user IN ('authenticated', 'anon') THEN
    IF v_uid IS NULL THEN
      RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
    END IF;

    IF TG_OP = 'UPDATE' THEN
      IF NEW.team_id IS DISTINCT FROM OLD.team_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
        RAISE EXCEPTION 'Cannot reassign membership team or user' USING ERRCODE = '42501';
      END IF;
    END IF;

    v_is_sys_admin := public.is_system_admin();

    IF NOT v_is_sys_admin THEN
      SELECT tm.role INTO v_actor_role
      FROM public.team_members tm
      WHERE tm.team_id = COALESCE(NEW.team_id, OLD.team_id)
        AND tm.user_id = v_uid;

      IF TG_OP = 'INSERT' THEN
        IF v_actor_role IS NULL OR v_actor_role NOT IN ('owner', 'admin') THEN
          RAISE EXCEPTION 'Only team owners or admins can add members' USING ERRCODE = '42501';
        END IF;
        IF NEW.role = 'owner' AND v_actor_role <> 'owner' THEN
          RAISE EXCEPTION 'Admins cannot grant ownership' USING ERRCODE = '42501';
        END IF;
      ELSIF TG_OP = 'UPDATE' THEN
        IF v_actor_role IS NULL OR v_actor_role NOT IN ('owner', 'admin') THEN
          RAISE EXCEPTION 'Only team owners or admins can update roles' USING ERRCODE = '42501';
        END IF;
        IF OLD.role = 'owner' AND v_actor_role <> 'owner' THEN
          RAISE EXCEPTION 'Admins cannot modify team owners' USING ERRCODE = '42501';
        END IF;
        IF NEW.role IN ('owner', 'admin') AND v_actor_role <> 'owner' THEN
          RAISE EXCEPTION 'Only team owners can promote members to admin or owner' USING ERRCODE = '42501';
        END IF;
      ELSIF TG_OP = 'DELETE' THEN
        IF OLD.user_id <> v_uid THEN
          IF v_actor_role IS NULL OR v_actor_role NOT IN ('owner', 'admin') THEN
            RAISE EXCEPTION 'Not authorized to remove team members' USING ERRCODE = '42501';
          END IF;
          IF OLD.role = 'owner' AND v_actor_role <> 'owner' THEN
            RAISE EXCEPTION 'Admins cannot remove team owners' USING ERRCODE = '42501';
          END IF;
        END IF;
      END IF;
    END IF;
  END IF;

  -- Final owner protection always applies so no team becomes ownerless
  IF (TG_OP = 'DELETE' AND OLD.role = 'owner')
     OR (TG_OP = 'UPDATE' AND OLD.role = 'owner' AND NEW.role <> 'owner') THEN
    SELECT count(*) INTO v_owner_count
    FROM public.team_members tm
    WHERE tm.team_id = OLD.team_id
      AND tm.role = 'owner';

    IF v_owner_count <= 1 THEN
      RAISE EXCEPTION 'Cannot remove or demote the final team owner' USING ERRCODE = 'P0001';
    END IF;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$;

CREATE OR REPLACE FUNCTION public.guard_and_timestamp_task()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_is_privileged boolean := false;
BEGIN
  IF TG_OP = 'UPDATE' THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
       OR NEW.team_id IS DISTINCT FROM OLD.team_id
       OR NEW.is_personal IS DISTINCT FROM OLD.is_personal
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Protected task ownership or workspace fields cannot be modified' USING ERRCODE = '42501';
    END IF;

    IF current_user IN ('authenticated', 'anon') AND v_uid IS NOT NULL AND OLD.is_personal = false THEN
      v_is_privileged := (OLD.owner_id = v_uid)
        OR public.has_team_role(OLD.team_id, ARRAY['owner', 'admin']::public.team_role[])
        OR public.is_system_admin();

      IF NOT v_is_privileged THEN
        IF NEW.title IS DISTINCT FROM OLD.title
           OR NEW.description IS DISTINCT FROM OLD.description
           OR NEW.priority IS DISTINCT FROM OLD.priority
           OR NEW.project_id IS DISTINCT FROM OLD.project_id
           OR NEW.due_date IS DISTINCT FROM OLD.due_date THEN
          RAISE EXCEPTION 'Assigned members may only update task status and ordering' USING ERRCODE = '42501';
        END IF;
      END IF;
    END IF;
  END IF;

  IF TG_OP = 'INSERT' THEN
    NEW.completed_at := CASE WHEN NEW.status = 'completed' THEN now() ELSE NULL END;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status = 'completed' AND OLD.status <> 'completed' THEN
      NEW.completed_at := now();
    ELSIF NEW.status <> 'completed' AND OLD.status = 'completed' THEN
      NEW.completed_at := NULL;
    ELSE
      NEW.completed_at := OLD.completed_at;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.create_team_invitation(
  p_team_id uuid,
  p_invited_email text,
  p_role public.team_role DEFAULT 'member',
  p_expires_in_days integer DEFAULT 7
)
RETURNS TABLE (invitation_id uuid, token text, expires_at timestamptz)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_is_sys_admin boolean := false;
  v_actor_role public.team_role;
  v_email text;
  v_token text;
  v_hash text;
  v_inv_id uuid;
  v_expires timestamptz;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_role NOT IN ('admin', 'member') THEN
    RAISE EXCEPTION 'Invitations can only grant admin or member roles' USING ERRCODE = '42501';
  END IF;

  v_is_sys_admin := public.is_system_admin();

  IF NOT v_is_sys_admin THEN
    SELECT tm.role INTO v_actor_role
    FROM public.team_members tm
    WHERE tm.team_id = p_team_id AND tm.user_id = v_uid;

    IF v_actor_role IS NULL OR v_actor_role NOT IN ('owner', 'admin') THEN
      RAISE EXCEPTION 'Only team owners or admins can create invitations' USING ERRCODE = '42501';
    END IF;

    IF p_role = 'admin' AND v_actor_role <> 'owner' THEN
      RAISE EXCEPTION 'Only team owners can invite admins' USING ERRCODE = '42501';
    END IF;
  END IF;

  v_email := lower(trim(COALESCE(p_invited_email, '')));
  IF v_email !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' THEN
    RAISE EXCEPTION 'Invalid email address';
  END IF;

  IF p_expires_in_days < 1 OR p_expires_in_days > 30 THEN
    RAISE EXCEPTION 'Expiration must be between 1 and 30 days';
  END IF;

  v_token := encode(extensions.gen_random_bytes(32), 'hex');
  v_hash := encode(extensions.digest(convert_to(v_token, 'UTF8'), 'sha256'), 'hex');
  v_expires := now() + make_interval(days => p_expires_in_days);

  INSERT INTO public.team_invitations (team_id, invited_email, role, token_hash, invited_by, expires_at)
  VALUES (p_team_id, v_email, p_role, v_hash, v_uid, v_expires)
  RETURNING id INTO v_inv_id;

  RETURN QUERY SELECT v_inv_id, v_token, v_expires;
END;
$$;

CREATE OR REPLACE FUNCTION public.revoke_team_invitation(p_invitation_id uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_inv public.team_invitations;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_inv
  FROM public.team_invitations
  WHERE id = p_invitation_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found' USING ERRCODE = 'P0002';
  END IF;

  IF NOT public.is_system_admin()
     AND NOT public.has_team_role(v_inv.team_id, ARRAY['owner', 'admin']::public.team_role[]) THEN
    RAISE EXCEPTION 'Only team owners or admins can revoke invitations' USING ERRCODE = '42501';
  END IF;

  IF v_inv.status <> 'pending' THEN
    RAISE EXCEPTION 'Only pending invitations can be revoked';
  END IF;

  UPDATE public.team_invitations
  SET status = 'revoked'
  WHERE id = v_inv.id;
END;
$$;

-- ----------------------------------------------------------------------------
-- 5. Additive RLS Policies granting System Admins full access across all
--    10 application tables (ordinary users remain strictly isolated)
-- ----------------------------------------------------------------------------

-- 5.1 profiles (trigger still blocks changes to id, email, created_at, is_system_admin)
DROP POLICY IF EXISTS profiles_system_admin_select ON public.profiles;
CREATE POLICY profiles_system_admin_select
  ON public.profiles FOR SELECT TO authenticated
  USING (public.is_system_admin());

DROP POLICY IF EXISTS profiles_system_admin_update ON public.profiles;
CREATE POLICY profiles_system_admin_update
  ON public.profiles FOR UPDATE TO authenticated
  USING (public.is_system_admin())
  WITH CHECK (public.is_system_admin());

-- 5.2 teams
DROP POLICY IF EXISTS teams_system_admin_all ON public.teams;
CREATE POLICY teams_system_admin_all
  ON public.teams FOR ALL TO authenticated
  USING (public.is_system_admin())
  WITH CHECK (public.is_system_admin());

-- 5.3 team_members
DROP POLICY IF EXISTS team_members_system_admin_all ON public.team_members;
CREATE POLICY team_members_system_admin_all
  ON public.team_members FOR ALL TO authenticated
  USING (public.is_system_admin())
  WITH CHECK (public.is_system_admin());

-- 5.4 team_invitations (read-only; writes stay via secure RPCs)
DROP POLICY IF EXISTS team_invitations_system_admin_select ON public.team_invitations;
CREATE POLICY team_invitations_system_admin_select
  ON public.team_invitations FOR SELECT TO authenticated
  USING (public.is_system_admin());

-- 5.5 projects
DROP POLICY IF EXISTS projects_system_admin_all ON public.projects;
CREATE POLICY projects_system_admin_all
  ON public.projects FOR ALL TO authenticated
  USING (public.is_system_admin())
  WITH CHECK (public.is_system_admin());

-- 5.6 tasks
DROP POLICY IF EXISTS tasks_system_admin_all ON public.tasks;
CREATE POLICY tasks_system_admin_all
  ON public.tasks FOR ALL TO authenticated
  USING (public.is_system_admin())
  WITH CHECK (public.is_system_admin());

-- 5.7 task_assignees
DROP POLICY IF EXISTS task_assignees_system_admin_all ON public.task_assignees;
CREATE POLICY task_assignees_system_admin_all
  ON public.task_assignees FOR ALL TO authenticated
  USING (public.is_system_admin())
  WITH CHECK (public.is_system_admin());

-- 5.8 comments
DROP POLICY IF EXISTS comments_system_admin_all ON public.comments;
CREATE POLICY comments_system_admin_all
  ON public.comments FOR ALL TO authenticated
  USING (public.is_system_admin())
  WITH CHECK (public.is_system_admin());

-- 5.9 notifications
DROP POLICY IF EXISTS notifications_system_admin_select ON public.notifications;
CREATE POLICY notifications_system_admin_select
  ON public.notifications FOR SELECT TO authenticated
  USING (public.is_system_admin());

DROP POLICY IF EXISTS notifications_system_admin_update ON public.notifications;
CREATE POLICY notifications_system_admin_update
  ON public.notifications FOR UPDATE TO authenticated
  USING (public.is_system_admin())
  WITH CHECK (public.is_system_admin());

-- 5.10 activity_logs
DROP POLICY IF EXISTS activity_logs_system_admin_select ON public.activity_logs;
CREATE POLICY activity_logs_system_admin_select
  ON public.activity_logs FOR SELECT TO authenticated
  USING (public.is_system_admin());

COMMIT;
