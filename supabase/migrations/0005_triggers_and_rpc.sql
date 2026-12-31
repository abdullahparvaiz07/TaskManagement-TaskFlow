-- ============================================================================
-- Migration 0005: Triggers, Integrity Guards, and Secure RPC Functions
-- TaskFlow Phase 3 — Supabase Database Architecture
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- 1. Automatic updated_at trigger
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_teams_updated_at
  BEFORE UPDATE ON public.teams FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_projects_updated_at
  BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_tasks_updated_at
  BEFORE UPDATE ON public.tasks FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER trg_comments_updated_at
  BEFORE UPDATE ON public.comments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ----------------------------------------------------------------------------
-- 2. Reliable Profile Creation on Signup + Backfill RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_full_name text;
  v_email text;
BEGIN
  v_email := lower(trim(COALESCE(NEW.email, '')));
  IF v_email = '' THEN
    RAISE EXCEPTION 'Cannot create profile without a valid auth.users email for user %', NEW.id;
  END IF;

  v_full_name := NULLIF(trim(COALESCE(NEW.raw_user_meta_data ->> 'full_name', '')), '');
  IF v_full_name IS NULL THEN
    v_full_name := COALESCE(NULLIF(split_part(v_email, '@', 1), ''), 'TaskFlow User');
  END IF;

  INSERT INTO public.profiles (id, full_name, email)
  VALUES (NEW.id, left(v_full_name, 120), v_email)
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Safe recovery RPC if an existing authenticated user lacks a profile
CREATE OR REPLACE FUNCTION public.ensure_profile()
RETURNS public.profiles
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_user record;
  v_profile public.profiles;
  v_full_name text;
  v_email text;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  SELECT * INTO v_profile FROM public.profiles WHERE id = v_uid;
  IF FOUND THEN
    RETURN v_profile;
  END IF;

  SELECT id, email, raw_user_meta_data
  INTO v_user
  FROM auth.users
  WHERE id = v_uid;

  IF NOT FOUND OR v_user.email IS NULL THEN
    RAISE EXCEPTION 'Authenticated user record is incomplete';
  END IF;

  v_email := lower(trim(v_user.email));
  v_full_name := COALESCE(
    NULLIF(trim(COALESCE(v_user.raw_user_meta_data ->> 'full_name', '')), ''),
    NULLIF(split_part(v_email, '@', 1), ''),
    'TaskFlow User'
  );

  INSERT INTO public.profiles (id, full_name, email)
  VALUES (v_uid, left(v_full_name, 120), v_email)
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email
  RETURNING * INTO v_profile;

  RETURN v_profile;
END;
$$;

-- Protect immutable profile columns from client updates
CREATE OR REPLACE FUNCTION public.guard_profile_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF current_user IN ('authenticated', 'anon') THEN
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.email IS DISTINCT FROM OLD.email
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Protected profile fields cannot be modified' USING ERRCODE = '42501';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_profile_update
  BEFORE UPDATE ON public.profiles FOR EACH ROW EXECUTE FUNCTION public.guard_profile_update();

-- ----------------------------------------------------------------------------
-- 3. Team Membership Integrity Guards & Assignment Cleanup
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_team_member_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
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

  -- Enforce actor checks for direct client calls (authenticated/anon);
  -- trusted SECURITY DEFINER RPCs (create_team, accept_team_invitation) run as function owner
  IF current_user IN ('authenticated', 'anon') THEN
    IF v_uid IS NULL THEN
      RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
    END IF;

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
      IF NEW.team_id IS DISTINCT FROM OLD.team_id OR NEW.user_id IS DISTINCT FROM OLD.user_id THEN
        RAISE EXCEPTION 'Cannot reassign membership team or user' USING ERRCODE = '42501';
      END IF;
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

  -- Final owner protection on UPDATE (demotion) or DELETE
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

CREATE TRIGGER trg_guard_team_member_changes
  BEFORE INSERT OR UPDATE OR DELETE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.guard_team_member_changes();

-- Clean up task assignments when a member leaves or is removed from a team
CREATE OR REPLACE FUNCTION public.cleanup_removed_member_assignments()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  DELETE FROM public.task_assignees ta
  USING public.tasks t
  WHERE ta.task_id = t.id
    AND ta.user_id = OLD.user_id
    AND t.is_personal = false
    AND t.team_id = OLD.team_id;

  RETURN OLD;
END;
$$;

CREATE TRIGGER trg_cleanup_removed_member_assignments
  AFTER DELETE ON public.team_members
  FOR EACH ROW EXECUTE FUNCTION public.cleanup_removed_member_assignments();

-- ----------------------------------------------------------------------------
-- 4. Project & Task Integrity Guards + Completion Timestamp
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.guard_project_update()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  IF NEW.is_personal IS DISTINCT FROM OLD.is_personal
     OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
     OR NEW.team_id IS DISTINCT FROM OLD.team_id THEN
    RAISE EXCEPTION 'Project ownership and workspace scope are immutable' USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_project_update
  BEFORE UPDATE ON public.projects FOR EACH ROW EXECUTE FUNCTION public.guard_project_update();

CREATE OR REPLACE FUNCTION public.validate_task_project_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_proj record;
BEGIN
  IF NEW.project_id IS NOT NULL THEN
    SELECT id, is_personal, owner_id, team_id
    INTO v_proj
    FROM public.projects
    WHERE id = NEW.project_id;

    IF NOT FOUND THEN
      RAISE EXCEPTION 'Referenced project does not exist' USING ERRCODE = '23503';
    END IF;

    IF NEW.is_personal = true THEN
      IF v_proj.is_personal = false OR v_proj.owner_id IS DISTINCT FROM NEW.owner_id THEN
        RAISE EXCEPTION 'Personal tasks can only reference personal projects owned by the same user' USING ERRCODE = '42501';
      END IF;
    ELSE
      IF v_proj.is_personal = true OR v_proj.team_id IS DISTINCT FROM NEW.team_id THEN
        RAISE EXCEPTION 'Team tasks can only reference projects belonging to the same team' USING ERRCODE = '42501';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_task_project_scope
  BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.validate_task_project_scope();

-- Field-level update protection & automatic completed_at timestamp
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
    -- Immutable fields for all users
    IF NEW.id IS DISTINCT FROM OLD.id
       OR NEW.owner_id IS DISTINCT FROM OLD.owner_id
       OR NEW.team_id IS DISTINCT FROM OLD.team_id
       OR NEW.is_personal IS DISTINCT FROM OLD.is_personal
       OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
      RAISE EXCEPTION 'Protected task ownership or workspace fields cannot be modified' USING ERRCODE = '42501';
    END IF;

    -- Restrict assigned-only members to status & kanban_order updates on direct client writes
    IF current_user IN ('authenticated', 'anon') AND v_uid IS NOT NULL AND OLD.is_personal = false THEN
      v_is_privileged := (OLD.owner_id = v_uid)
        OR public.has_team_role(OLD.team_id, ARRAY['owner', 'admin']::public.team_role[]);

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

  -- Database-managed completion timestamp
  IF TG_OP = 'INSERT' THEN
    NEW.completed_at := CASE WHEN NEW.status = 'completed' THEN now() ELSE NULL END;
  ELSIF TG_OP = 'UPDATE' THEN
    IF NEW.status = 'completed' AND OLD.status <> 'completed' THEN
      NEW.completed_at := now();
    ELSIF NEW.status <> 'completed' AND OLD.status = 'completed' THEN
      NEW.completed_at := NULL;
    ELSE
      -- Preserve existing completed_at when unrelated fields change
      NEW.completed_at := OLD.completed_at;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_guard_and_timestamp_task
  BEFORE INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.guard_and_timestamp_task();

-- Validate task_assignees belong to the task's scope
CREATE OR REPLACE FUNCTION public.validate_task_assignee()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_task record;
BEGIN
  SELECT id, is_personal, owner_id, team_id
  INTO v_task
  FROM public.tasks
  WHERE id = NEW.task_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Task does not exist' USING ERRCODE = '23503';
  END IF;

  IF v_task.is_personal = true THEN
    IF NEW.user_id IS DISTINCT FROM v_task.owner_id THEN
      RAISE EXCEPTION 'Personal tasks cannot be assigned to other users' USING ERRCODE = '42501';
    END IF;
  ELSE
    -- Serialize against concurrent team_members removals
    PERFORM 1 FROM public.teams t WHERE t.id = v_task.team_id FOR UPDATE;

    IF NOT EXISTS (
      SELECT 1 FROM public.team_members tm
      WHERE tm.team_id = v_task.team_id AND tm.user_id = NEW.user_id
    ) THEN
      RAISE EXCEPTION 'Task assignees must belong to the task team' USING ERRCODE = '42501';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_validate_task_assignee
  BEFORE INSERT OR UPDATE ON public.task_assignees
  FOR EACH ROW EXECUTE FUNCTION public.validate_task_assignee();

-- ----------------------------------------------------------------------------
-- 5. Notifications & Activity Log Triggers
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.notify_task_assigned()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_task record;
BEGIN
  -- Avoid notifying users when they assign a task to themselves
  IF NEW.user_id = NEW.assigned_by THEN
    RETURN NEW;
  END IF;

  SELECT id, title, is_personal INTO v_task FROM public.tasks WHERE id = NEW.task_id;
  IF NOT FOUND OR v_task.is_personal = true THEN
    RETURN NEW;
  END IF;

  INSERT INTO public.notifications (user_id, title, message, type, related_task_id)
  VALUES (
    NEW.user_id,
    'New task assigned',
    format('You were assigned to "%s".', v_task.title),
    'assignment',
    v_task.id
  );

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_notify_task_assigned
  AFTER INSERT ON public.task_assignees
  FOR EACH ROW EXECUTE FUNCTION public.notify_task_assigned();

CREATE OR REPLACE FUNCTION public.log_task_activity()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_actor uuid := COALESCE(auth.uid(), NEW.owner_id);
  v_action text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_action := 'created task';
  ELSIF TG_OP = 'UPDATE' AND NEW.status IS DISTINCT FROM OLD.status THEN
    v_action := format('moved to %s', replace(NEW.status::text, '_', ' '));
  ELSE
    RETURN NEW;
  END IF;

  INSERT INTO public.activity_logs (actor_id, team_id, task_id, action, target)
  VALUES (v_actor, NEW.team_id, NEW.id, v_action, NEW.title);

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_log_task_activity
  AFTER INSERT OR UPDATE ON public.tasks
  FOR EACH ROW EXECUTE FUNCTION public.log_task_activity();

-- ----------------------------------------------------------------------------
-- 6. Secure RPC Functions
-- ----------------------------------------------------------------------------

-- Atomic team creation + owner membership
CREATE OR REPLACE FUNCTION public.create_team(p_name text, p_description text DEFAULT '')
RETURNS public.teams
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_team public.teams;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  PERFORM public.ensure_profile();

  INSERT INTO public.teams (name, description, created_by)
  VALUES (trim(p_name), COALESCE(p_description, ''), v_uid)
  RETURNING * INTO v_team;

  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (v_team.id, v_uid, 'owner');

  INSERT INTO public.activity_logs (actor_id, team_id, action, target)
  VALUES (v_uid, v_team.id, 'created team', v_team.name);

  RETURN v_team;
END;
$$;

-- Create cryptographically secure team invitation (returns plaintext token once)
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

  SELECT tm.role INTO v_actor_role
  FROM public.team_members tm
  WHERE tm.team_id = p_team_id AND tm.user_id = v_uid;

  IF v_actor_role IS NULL OR v_actor_role NOT IN ('owner', 'admin') THEN
    RAISE EXCEPTION 'Only team owners or admins can create invitations' USING ERRCODE = '42501';
  END IF;

  IF p_role = 'admin' AND v_actor_role <> 'owner' THEN
    RAISE EXCEPTION 'Only team owners can invite admins' USING ERRCODE = '42501';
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

-- Accept team invitation atomically with row lock, confirmed email check & single-use guard
CREATE OR REPLACE FUNCTION public.accept_team_invitation(p_token text)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_uid uuid := auth.uid();
  v_user record;
  v_hash text;
  v_inv public.team_invitations;
BEGIN
  IF v_uid IS NULL THEN
    RAISE EXCEPTION 'Authentication required' USING ERRCODE = '42501';
  END IF;

  IF p_token IS NULL OR length(trim(p_token)) < 16 THEN
    RAISE EXCEPTION 'Invalid invitation token' USING ERRCODE = '42501';
  END IF;

  SELECT id, lower(trim(email)) AS email, email_confirmed_at
  INTO v_user
  FROM auth.users
  WHERE id = v_uid;

  IF NOT FOUND OR v_user.email_confirmed_at IS NULL THEN
    RAISE EXCEPTION 'A confirmed email address is required to accept invitations' USING ERRCODE = '42501';
  END IF;

  v_hash := encode(extensions.digest(convert_to(trim(p_token), 'UTF8'), 'sha256'), 'hex');

  SELECT * INTO v_inv
  FROM public.team_invitations ti
  WHERE ti.token_hash = v_hash
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Invitation not found' USING ERRCODE = 'P0002';
  END IF;

  IF v_inv.status <> 'pending' THEN
    RAISE EXCEPTION 'Invitation has already been used or revoked' USING ERRCODE = '42501';
  END IF;

  IF v_inv.expires_at <= now() THEN
    UPDATE public.team_invitations SET status = 'expired' WHERE id = v_inv.id;
    RAISE EXCEPTION 'Invitation has expired' USING ERRCODE = '42501';
  END IF;

  IF v_inv.invited_email <> v_user.email THEN
    RAISE EXCEPTION 'This invitation was issued for a different email address' USING ERRCODE = '42501';
  END IF;

  PERFORM public.ensure_profile();

  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (v_inv.team_id, v_uid, v_inv.role)
  ON CONFLICT (team_id, user_id) DO NOTHING;

  UPDATE public.team_invitations
  SET status = 'accepted', accepted_at = now()
  WHERE id = v_inv.id;

  INSERT INTO public.activity_logs (actor_id, team_id, action, target)
  VALUES (v_uid, v_inv.team_id, 'joined team', 'via invitation');

  RETURN v_inv.team_id;
END;
$$;

-- Revoke pending team invitation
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

  IF NOT public.has_team_role(v_inv.team_id, ARRAY['owner', 'admin']::public.team_role[]) THEN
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

-- Restrict RPC execution strictly to authenticated users
REVOKE ALL ON FUNCTION public.ensure_profile() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_team(text, text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.create_team_invitation(uuid, text, public.team_role, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.accept_team_invitation(text) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.revoke_team_invitation(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.ensure_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_team(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.create_team_invitation(uuid, text, public.team_role, integer) TO authenticated;
GRANT EXECUTE ON FUNCTION public.accept_team_invitation(text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.revoke_team_invitation(uuid) TO authenticated;

COMMIT;
