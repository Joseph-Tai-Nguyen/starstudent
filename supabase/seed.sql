-- Local development seed data. Runs on `supabase start` / `supabase db reset` only.
-- Never run against a hosted project. All data is fictional.
--
-- Demo sign-in:  parent@example.com / missionstars   (parent PIN: 1234)

insert into auth.users (
  instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
  confirmation_token, recovery_token, email_change_token_new, email_change
) values (
  '00000000-0000-0000-0000-000000000000',
  '11111111-1111-4111-8111-111111111111',
  'authenticated', 'authenticated', 'parent@example.com',
  extensions.crypt('missionstars', extensions.gen_salt('bf')), now(),
  '{"provider":"email","providers":["email"]}', '{"display_name":"Demo Parent"}',
  now(), now(), '', '', '', ''
);

insert into auth.identities (
  id, user_id, provider_id, identity_data, provider, last_sign_in_at, created_at, updated_at
) values (
  gen_random_uuid(),
  '11111111-1111-4111-8111-111111111111',
  '11111111-1111-4111-8111-111111111111',
  '{"sub":"11111111-1111-4111-8111-111111111111","email":"parent@example.com","email_verified":true}',
  'email', now(), now(), now()
);

insert into public.workspaces (id, name, workspace_type, timezone, created_by)
values ('22222222-2222-4222-8222-222222222222', 'The Demo Family', 'family', 'America/Toronto',
        '11111111-1111-4111-8111-111111111111');

insert into public.workspace_members (workspace_id, user_id, role)
values ('22222222-2222-4222-8222-222222222222', '11111111-1111-4111-8111-111111111111', 'owner');

insert into public.workspace_private (workspace_id, parent_pin_hash)
values ('22222222-2222-4222-8222-222222222222', extensions.crypt('1234', extensions.gen_salt('bf')));

insert into public.child_profiles (id, workspace_id, display_name, avatar, color) values
  ('33333333-3333-4333-8333-333333333331', '22222222-2222-4222-8222-222222222222', 'Ava', '🦊', 'coral'),
  ('33333333-3333-4333-8333-333333333332', '22222222-2222-4222-8222-222222222222', 'Leo', '🚀', 'sky');

insert into public.missions (id, workspace_id, title, description, star_value, recurrence, weekdays, start_on, created_by) values
  ('44444444-4444-4444-8444-444444444441', '22222222-2222-4222-8222-222222222222',
   'Make your bed', 'Pillow on top, blanket flat.', 2, 'daily', '{}',
   (now() at time zone 'America/Toronto')::date - 6, '11111111-1111-4111-8111-111111111111'),
  ('44444444-4444-4444-8444-444444444442', '22222222-2222-4222-8222-222222222222',
   'Feed the fish', 'One pinch of food.', 1, 'daily', '{}',
   (now() at time zone 'America/Toronto')::date - 6, '11111111-1111-4111-8111-111111111111'),
  ('44444444-4444-4444-8444-444444444443', '22222222-2222-4222-8222-222222222222',
   'Help with recycling', 'Sort and carry the bins out.', 5, 'weekly', '{1,4}',
   (now() at time zone 'America/Toronto')::date - 6, '11111111-1111-4111-8111-111111111111');

-- Back-date the links so the past week of assignments can be generated.
insert into public.mission_children (mission_id, child_id, workspace_id, created_at) values
  ('44444444-4444-4444-8444-444444444441', '33333333-3333-4333-8333-333333333331', '22222222-2222-4222-8222-222222222222', now() - interval '7 days'),
  ('44444444-4444-4444-8444-444444444441', '33333333-3333-4333-8333-333333333332', '22222222-2222-4222-8222-222222222222', now() - interval '7 days'),
  ('44444444-4444-4444-8444-444444444442', '33333333-3333-4333-8333-333333333332', '22222222-2222-4222-8222-222222222222', now() - interval '7 days'),
  ('44444444-4444-4444-8444-444444444443', '33333333-3333-4333-8333-333333333331', '22222222-2222-4222-8222-222222222222', now() - interval '7 days');

insert into public.rewards (workspace_id, title, description, star_cost, requires_approval) values
  ('22222222-2222-4222-8222-222222222222', 'Pick the family movie', 'You choose Friday''s movie.', 10, true),
  ('22222222-2222-4222-8222-222222222222', 'Extra bedtime story', 'One more chapter tonight.', 4, false),
  ('22222222-2222-4222-8222-222222222222', 'Trip to the park', 'An afternoon at the park of your choice.', 25, true);

-- Simulate a few days of history by acting as the demo parent through the
-- same domain functions the app uses.
do $$
declare
  v_assignment record;
  v_submission uuid;
begin
  perform set_config('request.jwt.claims',
    '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}', true);

  perform public.ensure_assignments('22222222-2222-4222-8222-222222222222',
    (now() at time zone 'America/Toronto')::date - 6, (now() at time zone 'America/Toronto')::date);

  for v_assignment in
    select id, due_on from public.mission_assignments
    where due_on < (now() at time zone 'America/Toronto')::date
      and (extract(day from due_on)::int + length(child_id::text)) % 3 <> 0
  loop
    v_submission := public.submit_assignment(v_assignment.id);
    perform public.review_submission(v_submission, true, null, 'Great job!');
  end loop;
end;
$$;
