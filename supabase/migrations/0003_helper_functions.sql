-- ============================================================================
-- Migration 0003: Non-Recursive Security Helper Functions
-- TaskFlow Phase 3 — Supabase Database Architecture
-- ============================================================================

BEGIN;

-- ----------------------------------------------------------------------------
-- Check if current authenticated user is a member of p_team_id
-- SECURITY DEFINER with fixed search_path avoids recursive RLS on team_members
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_team_member(p_team_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND p_team_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.team_members tm
      WHERE tm.team_id = p_team_id
        AND tm.user_id = auth.uid()
    );
$$;

-- ----------------------------------------------------------------------------
-- Return current authenticated user's role in p_team_id (NULL if non-member)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_team_role(p_team_id uuid)
RETURNS public.team_role
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT tm.role
  FROM public.team_members tm
  WHERE tm.team_id = p_team_id
    AND tm.user_id = auth.uid()
  LIMIT 1;
$$;

-- ----------------------------------------------------------------------------
-- Check if current authenticated user holds any role in p_roles for p_team_id
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.has_team_role(p_team_id uuid, p_roles public.team_role[])
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND p_team_id IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.team_members tm
      WHERE tm.team_id = p_team_id
        AND tm.user_id = auth.uid()
        AND tm.role = ANY(p_roles)
    );
$$;

-- ----------------------------------------------------------------------------
-- Check if current authenticated user shares at least one team with p_user_id
-- Used to scope profile visibility and prevent email enumeration
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.shares_team_with(p_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.team_members my_tm
      JOIN public.team_members other_tm
        ON my_tm.team_id = other_tm.team_id
      WHERE my_tm.user_id = auth.uid()
        AND other_tm.user_id = p_user_id
    );
$$;

-- ----------------------------------------------------------------------------
-- Check if current authenticated user can access a given task
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.can_access_task(p_task_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.tasks t
      WHERE t.id = p_task_id
        AND (
          (t.is_personal = true AND t.owner_id = auth.uid())
          OR (t.is_personal = false AND public.is_team_member(t.team_id))
        )
    );
$$;

-- ----------------------------------------------------------------------------
-- Check if current authenticated user is assigned to p_task_id
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.is_task_assignee(p_task_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = ''
AS $$
  SELECT auth.uid() IS NOT NULL
    AND EXISTS (
      SELECT 1
      FROM public.task_assignees ta
      WHERE ta.task_id = p_task_id
        AND ta.user_id = auth.uid()
    );
$$;

-- ----------------------------------------------------------------------------
-- Return safe teammate profile directory for a given team (excludes private email)
-- ----------------------------------------------------------------------------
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
    AND public.is_team_member(p_team_id);
$$;

-- ----------------------------------------------------------------------------
-- Restrict execution privileges strictly to authenticated users
-- ----------------------------------------------------------------------------
REVOKE ALL ON FUNCTION public.is_team_member(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_team_role(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.has_team_role(uuid, public.team_role[]) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.shares_team_with(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.can_access_task(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.is_task_assignee(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_team_profiles(uuid) FROM PUBLIC;

GRANT EXECUTE ON FUNCTION public.is_team_member(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_team_role(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_team_role(uuid, public.team_role[]) TO authenticated;
GRANT EXECUTE ON FUNCTION public.shares_team_with(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_task(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_task_assignee(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_team_profiles(uuid) TO authenticated;

COMMIT;
