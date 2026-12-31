-- ============================================================================
-- Development-Only Seed Script (DO NOT RUN IN PRODUCTION)
-- TaskFlow Phase 3 — Supabase Database Architecture
-- ============================================================================
-- Prerequisites:
--   1. Create 2+ test users via Supabase Auth (Dashboard -> Authentication -> Users)
--      so valid auth.users and profiles records exist.
--   2. This script NEVER inserts synthetic users into auth.users.
-- ============================================================================

DO $$
DECLARE
  v_user_a uuid;
  v_user_b uuid;
  v_team_id uuid;
  v_personal_proj uuid;
  v_team_proj uuid;
  v_task_personal uuid;
  v_task_team uuid;
BEGIN
  SELECT id INTO v_user_a FROM public.profiles ORDER BY created_at ASC LIMIT 1;
  SELECT id INTO v_user_b FROM public.profiles ORDER BY created_at ASC OFFSET 1 LIMIT 1;

  IF v_user_a IS NULL THEN
    RAISE NOTICE 'Skipping seed_dev.sql: no profiles found. Sign up at least one user first.';
    RETURN;
  END IF;

  -- Personal project for User A
  INSERT INTO public.projects (is_personal, owner_id, name, description, status, color)
  VALUES (true, v_user_a, 'Personal Semester Prep', 'Private coursework & reading goals', 'in_progress', '#0EA5E9')
  RETURNING id INTO v_personal_proj;

  -- Personal task for User A
  INSERT INTO public.tasks (title, description, status, priority, is_personal, owner_id, project_id, due_date)
  VALUES ('Review PostgreSQL RLS docs', 'Study non-recursive policy patterns', 'todo', 'medium', true, v_user_a, v_personal_proj, current_date + 3)
  RETURNING id INTO v_task_personal;

  -- Team & Team Project
  INSERT INTO public.teams (name, description, created_by)
  VALUES ('Capstone Engineering', 'CS-513 collaborative workspace', v_user_a)
  RETURNING id INTO v_team_id;

  INSERT INTO public.team_members (team_id, user_id, role)
  VALUES (v_team_id, v_user_a, 'owner');

  IF v_user_b IS NOT NULL THEN
    INSERT INTO public.team_members (team_id, user_id, role)
    VALUES (v_team_id, v_user_b, 'member')
    ON CONFLICT (team_id, user_id) DO NOTHING;
  END IF;

  INSERT INTO public.projects (is_personal, owner_id, team_id, name, description, status, color, deadline)
  VALUES (false, v_user_a, v_team_id, 'TaskFlow Web App', 'Core SaaS app & Supabase integration', 'in_progress', '#6366F1', current_date + 14)
  RETURNING id INTO v_team_proj;

  INSERT INTO public.tasks (title, description, status, priority, is_personal, owner_id, team_id, project_id, due_date, kanban_order)
  VALUES ('Implement Kanban drag-and-drop', 'Sync status updates with Supabase', 'in_progress', 'high', false, v_user_a, v_team_id, v_team_proj, current_date + 2, 1)
  RETURNING id INTO v_task_team;

  IF v_user_b IS NOT NULL THEN
    INSERT INTO public.task_assignees (task_id, user_id, assigned_by)
    VALUES (v_task_team, v_user_b, v_user_a);
  END IF;

  RAISE NOTICE 'Development seed completed for team %', v_team_id;
END
$$;
