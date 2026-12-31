-- ============================================================================
-- TaskFlow Phase 3 — Security & Integrity Verification Test Suite
-- ============================================================================
-- Runs inside a transaction and rolls back at the end so it leaves no test data.
-- Execute in Supabase SQL Editor or local PostgreSQL after migrations 0001-0005.
-- ============================================================================

BEGIN;

DO $$
DECLARE
  v_user_a uuid := '11111111-1111-1111-1111-111111111111';
  v_user_b uuid := '22222222-2222-2222-2222-222222222222';
  v_user_c uuid := '33333333-3333-3333-3333-333333333333';
  v_team_1 uuid;
  v_team_2 uuid;
  v_proj_a_personal uuid;
  v_proj_team1 uuid;
  v_proj_team2 uuid;
  v_task_a_personal uuid;
  v_task_team1 uuid;
  v_inv_token text;
  v_inv_id uuid;
  v_count integer;
  v_failed boolean;
BEGIN
  -- --------------------------------------------------------------------------
  -- Setup synthetic auth.users (rolled back at end of test transaction)
  -- --------------------------------------------------------------------------
  INSERT INTO auth.users (id, email, email_confirmed_at, raw_user_meta_data, aud, role)
  VALUES
    (v_user_a, 'alice@taskflow.test', now(), '{"full_name":"Alice Owner"}'::jsonb, 'authenticated', 'authenticated'),
    (v_user_b, 'bob@taskflow.test', now(), '{"full_name":"Bob Member"}'::jsonb, 'authenticated', 'authenticated'),
    (v_user_c, 'carol@taskflow.test', now(), '{"full_name":"Carol Outsider"}'::jsonb, 'authenticated', 'authenticated');

  -- 1. Verify automatic profile creation
  SELECT count(*) INTO v_count FROM public.profiles WHERE id IN (v_user_a, v_user_b, v_user_c);
  ASSERT v_count = 3, 'FAIL: Profile creation trigger did not create all 3 profiles';

  -- 2. Verify profile recovery (ensure_profile)
  DELETE FROM public.profiles WHERE id = v_user_c;
  PERFORM set_config('request.jwt.claim.sub', v_user_c::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_c, 'role', 'authenticated')::text, true);
  PERFORM set_config('role', 'authenticated', true);
  PERFORM public.ensure_profile();
  SELECT count(*) INTO v_count FROM public.profiles WHERE id = v_user_c;
  ASSERT v_count = 1, 'FAIL: ensure_profile() did not recover missing profile';

  -- Reset to superuser/postgres for setup, then switch roles per test
  RESET role;

  -- Create Team 1 (Alice owner) and Team 2 (Carol owner) via create_team()
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  SELECT id INTO v_team_1 FROM public.create_team('Team Alpha', 'Primary team');

  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_c::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_c, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  SELECT id INTO v_team_2 FROM public.create_team('Team Beta', 'Separate team');

  -- Test: Anonymous access is rejected
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', '', true);
  PERFORM set_config('request.jwt.claims', '{}', true);
  SET LOCAL role anon;
  v_failed := false;
  BEGIN
    SELECT count(*) INTO v_count FROM public.tasks;
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: Anonymous role could query public.tasks';

  -- Test: Alice creates personal project & personal task, and Team 1 project & task
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;

  INSERT INTO public.projects (is_personal, owner_id, name)
  VALUES (true, v_user_a, 'Alice Private Project')
  RETURNING id INTO v_proj_a_personal;

  INSERT INTO public.tasks (title, is_personal, owner_id, project_id)
  VALUES ('Alice Private Task', true, v_user_a, v_proj_a_personal)
  RETURNING id INTO v_task_a_personal;

  INSERT INTO public.projects (is_personal, owner_id, team_id, name)
  VALUES (false, v_user_a, v_team_1, 'Team Alpha Project')
  RETURNING id INTO v_proj_team1;

  INSERT INTO public.tasks (title, is_personal, owner_id, team_id, project_id)
  VALUES ('Team Alpha Task', false, v_user_a, v_team_1, v_proj_team1)
  RETURNING id INTO v_task_team1;

  -- Test: Carol creates Team 2 project
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_c::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_c, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  INSERT INTO public.projects (is_personal, owner_id, team_id, name)
  VALUES (false, v_user_c, v_team_2, 'Team Beta Project')
  RETURNING id INTO v_proj_team2;

  -- Test: User B cannot read User A's personal tasks
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  SELECT count(*) INTO v_count FROM public.tasks WHERE id = v_task_a_personal;
  ASSERT v_count = 0, 'FAIL: User B could read User A personal task';

  -- Test: Non-members cannot access Team Alpha resources
  SELECT count(*) INTO v_count FROM public.teams WHERE id = v_team_1;
  ASSERT v_count = 0, 'FAIL: Non-member could read Team Alpha';

  -- Test: Personal tasks cannot reference another user's personal project
  v_failed := false;
  BEGIN
    INSERT INTO public.tasks (title, is_personal, owner_id, project_id)
    VALUES ('Sneaky Personal Task', true, v_user_b, v_proj_a_personal);
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: User B referenced User A personal project';

  -- Test: Invitation creation, recipient restriction, acceptance, and single-use
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  SELECT invitation_id, token INTO v_inv_id, v_inv_token
  FROM public.create_team_invitation(v_team_1, 'bob@taskflow.test', 'member', 7);

  -- Carol (wrong recipient) cannot accept Bob's invitation
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_c::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_c, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  v_failed := false;
  BEGIN
    PERFORM public.accept_team_invitation(v_inv_token);
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: Wrong recipient accepted invitation';

  -- Bob accepts invitation
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  PERFORM public.accept_team_invitation(v_inv_token);

  -- Token cannot be reused
  v_failed := false;
  BEGIN
    PERFORM public.accept_team_invitation(v_inv_token);
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: Invitation token was reused';

  -- Test: Team member Bob cannot promote himself to admin
  v_failed := false;
  BEGIN
    UPDATE public.team_members SET role = 'admin' WHERE team_id = v_team_1 AND user_id = v_user_b;
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: Member promoted self to admin';

  -- Test: Teammate Bob cannot read Alice's private profile email, but can call get_team_profiles
  SELECT count(*) INTO v_count FROM public.profiles WHERE id = v_user_a;
  ASSERT v_count = 0, 'FAIL: Teammate Bob could read Alice private profile row/email';
  SELECT count(*) INTO v_count FROM public.get_team_profiles(v_team_1) WHERE id = v_user_a;
  ASSERT v_count = 1, 'FAIL: Teammate Bob could not read safe team profile directory';

  -- Test: Expired invitation cannot be accepted
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  SELECT invitation_id, token INTO v_inv_id, v_inv_token
  FROM public.create_team_invitation(v_team_1, 'carol@taskflow.test', 'member', 7);
  RESET role;
  UPDATE public.team_invitations SET expires_at = now() - interval '1 hour' WHERE id = v_inv_id;
  PERFORM set_config('request.jwt.claim.sub', v_user_c::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_c, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  v_failed := false;
  BEGIN
    PERFORM public.accept_team_invitation(v_inv_token);
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: Expired invitation was accepted';

  -- Switch back to Bob for remaining member tests
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;

  -- Test: Cross-team project reference rejected
  v_failed := false;
  BEGIN
    INSERT INTO public.tasks (title, is_personal, owner_id, team_id, project_id)
    VALUES ('Cross Team Project Task', false, v_user_b, v_team_1, v_proj_team2);
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: Cross-team project reference succeeded';

  -- Test: Alice assigns Bob to Team Alpha task; Bob can update status, NOT title/owner_id
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  INSERT INTO public.task_assignees (task_id, user_id, assigned_by)
  VALUES (v_task_team1, v_user_b, v_user_a);

  -- Verify assignment notification created for Bob & Alice cannot read it
  SELECT count(*) INTO v_count FROM public.notifications WHERE user_id = v_user_b;
  ASSERT v_count = 0, 'FAIL: Alice could read Bob notification';

  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  SELECT count(*) INTO v_count FROM public.notifications WHERE user_id = v_user_b;
  ASSERT v_count = 1, 'FAIL: Bob did not receive assignment notification';

  -- Bob cannot forge notifications
  v_failed := false;
  BEGIN
    INSERT INTO public.notifications (user_id, title, message)
    VALUES (v_user_a, 'Forged', 'Should fail');
  EXCEPTION WHEN insufficient_privilege THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: User could insert forged notification';

  -- Bob can update status on assigned task
  UPDATE public.tasks SET status = 'in_progress' WHERE id = v_task_team1;

  -- Bob cannot update protected title or owner_id on assigned task
  v_failed := false;
  BEGIN
    UPDATE public.tasks SET title = 'Hacked Title' WHERE id = v_task_team1;
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: Assigned member modified protected task title';

  v_failed := false;
  BEGIN
    UPDATE public.tasks SET owner_id = v_user_b WHERE id = v_task_team1;
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: User modified protected task owner_id';

  -- Test: Cross-team assignment rejected (Alice cannot assign Carol to Team Alpha task)
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  v_failed := false;
  BEGIN
    INSERT INTO public.task_assignees (task_id, user_id, assigned_by)
    VALUES (v_task_team1, v_user_c, v_user_a);
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: Cross-team task assignment succeeded';

  -- Test: Promote Bob to admin, verify admin cannot remove owner Alice
  UPDATE public.team_members SET role = 'admin' WHERE team_id = v_team_1 AND user_id = v_user_b;

  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_b::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_b, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  v_failed := false;
  BEGIN
    DELETE FROM public.team_members WHERE team_id = v_team_1 AND user_id = v_user_a;
  EXCEPTION WHEN OTHERS THEN
    v_failed := true;
  END;
  ASSERT v_failed, 'FAIL: Admin removed team owner';

  -- Test: Deleting project preserves tasks & team_id
  RESET role;
  PERFORM set_config('request.jwt.claim.sub', v_user_a::text, true);
  PERFORM set_config('request.jwt.claims', json_build_object('sub', v_user_a, 'role', 'authenticated')::text, true);
  SET LOCAL role authenticated;
  DELETE FROM public.projects WHERE id = v_proj_team1;
  SELECT count(*) INTO v_count
  FROM public.tasks
  WHERE id = v_task_team1 AND project_id IS NULL AND team_id = v_team_1;
  ASSERT v_count = 1, 'FAIL: Deleting project did not preserve task and team_id';

  -- Test: Removing member Bob cleans up his task assignments and revokes team access
  DELETE FROM public.team_members WHERE team_id = v_team_1 AND user_id = v_user_b;
  SELECT count(*) INTO v_count FROM public.task_assignees WHERE task_id = v_task_team1 AND user_id = v_user_b;
  ASSERT v_count = 0, 'FAIL: Removed member assignments were not cleaned up';

  -- Test: Team deletion succeeds despite final-owner trigger
  DELETE FROM public.teams WHERE id = v_team_1;
  SELECT count(*) INTO v_count FROM public.teams WHERE id = v_team_1;
  ASSERT v_count = 0, 'FAIL: Team deletion blocked by final-owner trigger';

  RAISE NOTICE 'ALL SECURITY VERIFICATION ASSERTIONS PASSED!';
END
$$;

ROLLBACK;
