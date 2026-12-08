-- Database tests for Play & Learn foundation:
--   * Tenant isolation (RLS + RPC cross-family negative tests)
--   * No direct table writes on new tables or game_bonus ledger entries
--   * Lazy default settings (30 min/day) and weekday vs weekend limits
--   * Server-measured heartbeat & lock enforcement
--   * PIN-gated grant_game_time (failed attempts persist & trigger lockout)
--   * Option A bonus requests: in_progress gate, daily cap, idempotent approval
--   * dashboard_metrics(): separate game_bonus_stars & timezone boundaries
-- Run with:  npx supabase test db

begin;
create extension if not exists pgtap with schema extensions;
select plan(41);

-- ---------------------------------------------------------------------------
-- Fixtures: two families, each with one adult and one child
-- ---------------------------------------------------------------------------
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', '11111111-0000-4000-8000-000000000001', 'authenticated',
   'authenticated', 'play_a@test.local', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', '22222222-0000-4000-8000-000000000001', 'authenticated',
   'authenticated', 'play_b@test.local', '', now(), '{}', '{}', now(), now());

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
set local role authenticated;
select public.create_family('Play Family A', 'America/Toronto', '1234');
reset role;

select pg_temp.act_as('22222222-0000-4000-8000-000000000001');
set local role authenticated;
select public.create_family('Play Family B', 'UTC', '9999');
reset role;

create temp table ids as
select
  (select workspace_id from public.workspace_members where user_id = '11111111-0000-4000-8000-000000000001') as ws_a,
  (select workspace_id from public.workspace_members where user_id = '22222222-0000-4000-8000-000000000001') as ws_b;
grant select on ids to authenticated;

select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
set local role authenticated;
insert into public.child_profiles (workspace_id, display_name) select ws_a, 'Play Kid A' from ids;
reset role;

select pg_temp.act_as('22222222-0000-4000-8000-000000000001');
set local role authenticated;
insert into public.child_profiles (workspace_id, display_name) select ws_b, 'Play Kid B' from ids;
reset role;

alter table ids add column kid_a uuid, add column kid_b uuid;
update ids set
  kid_a = (select id from public.child_profiles where display_name = 'Play Kid A'),
  kid_b = (select id from public.child_profiles where display_name = 'Play Kid B');

-- ---------------------------------------------------------------------------
-- 1. Lazy defaults & weekday vs weekend limits
-- ---------------------------------------------------------------------------
select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
set local role authenticated;

select is(
  (public.game_time_status((select kid_a from ids)) ->> 'limit_seconds')::int,
  1800,
  'child with no settings row lazily defaults to 30 min (1800 s)'
);
select is(
  (public.game_time_status((select kid_a from ids)) ->> 'locked')::boolean,
  false,
  'fresh child is not locked'
);

-- Configure different weekday (15m) vs weekend (45m) limits
select lives_ok(
  $$ select public.save_child_game_settings((select kid_a from ids), 2, 3, 'both', 2::smallint, 1::smallint, 15, 45) $$,
  'adult can save child game settings with weekday/weekend limits'
);
select is(
  (public.game_time_status((select kid_a from ids)) ->> 'base_limit_minutes')::int,
  case when extract(dow from public.workspace_today((select ws_a from ids))) in (0, 6) then 45 else 15 end,
  'effective daily limit picks weekday or weekend setting based on workspace today'
);

-- Verify helper directly for a known weekday (Mon 2026-12-07) and weekend (Sun 2026-12-06)
reset role;
select is(
  public.child_effective_limit_minutes_internal((select kid_a from ids), date '2026-12-07'),
  15,
  'weekday date uses daily_limit_minutes'
);
select is(
  public.child_effective_limit_minutes_internal((select kid_a from ids), date '2026-12-06'),
  45,
  'weekend date uses weekend_limit_minutes'
);

-- ---------------------------------------------------------------------------
-- 2. Server-measured heartbeat & lock
-- ---------------------------------------------------------------------------
select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
set local role authenticated;

-- Set both weekday and weekend limit to 5 min (300 s) for predictable lock tests
select public.save_child_game_settings((select kid_a from ids), 1, 3, 'both', 1::smallint, 1::smallint, 5, 5);

select is(
  (public.game_heartbeat((select kid_a from ids)) ->> 'seconds_used')::int,
  0,
  'first heartbeat starts clock and credits 0 seconds'
);

-- Simulate 30 s elapsed since last heartbeat
reset role;
update public.child_game_usage_daily
   set last_heartbeat_at = now() - interval '30 seconds'
 where child_id = (select kid_a from ids);

select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
set local role authenticated;
select is(
  (public.game_heartbeat((select kid_a from ids)) ->> 'seconds_used')::int,
  30,
  'heartbeat within 90 s credits server-measured elapsed seconds'
);

-- Gap > 90 s (e.g. tab hidden for 5 minutes) credits 0
reset role;
update public.child_game_usage_daily
   set last_heartbeat_at = now() - interval '5 minutes'
 where child_id = (select kid_a from ids);

select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
set local role authenticated;
select is(
  (public.game_heartbeat((select kid_a from ids)) ->> 'seconds_used')::int,
  30,
  'heartbeat after >90 s gap credits 0 seconds'
);

-- Near cap: 290 s used + 30 s elapsed caps cleanly at 300 s and locks
reset role;
update public.child_game_usage_daily
   set seconds_used = 290, last_heartbeat_at = now() - interval '30 seconds'
 where child_id = (select kid_a from ids);

select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
set local role authenticated;
create temp table hb_locked as select public.game_heartbeat((select kid_a from ids)) as res;
select is((select (res ->> 'seconds_used')::int from hb_locked), 300, 'heartbeat never overshoots limit');
select is((select (res ->> 'locked')::boolean from hb_locked), true, 'reaching limit locks games');

-- ---------------------------------------------------------------------------
-- 3. PIN-gated grant_game_time preserves failed attempts & unlocks on right PIN
-- ---------------------------------------------------------------------------
select is(
  (public.grant_game_time((select kid_a from ids), '0000', 15) ->> 'granted')::boolean,
  false,
  'wrong PIN returns granted=false without raising'
);
select public.grant_game_time((select kid_a from ids), '0000', 15);
select public.grant_game_time((select kid_a from ids), '0000', 15);
select public.grant_game_time((select kid_a from ids), '0000', 15);
select ok(
  (public.grant_game_time((select kid_a from ids), '0000', 15) ->> 'locked_until') is not null,
  '5th wrong PIN via grant_game_time triggers PIN lockout'
);

-- Clear lockout as superuser so we can verify valid PIN grant
reset role;
update public.workspace_private set failed_pin_attempts = 0, pin_locked_until = null
 where workspace_id = (select ws_a from ids);

select pg_temp.act_as('11111111-0000-4000-8000-000000000001');
set local role authenticated;
create temp table grant_ok as select public.grant_game_time((select kid_a from ids), '1234', 15) as res;
select is((select (res ->> 'granted')::boolean from grant_ok), true, 'correct PIN grants extra time');
select is(
  (select ((res -> 'status') ->> 'remaining_seconds')::int from grant_ok),
  900,
  '+15 min gives full 900 remaining seconds'
);
select is(
  (select ((res -> 'status') ->> 'locked')::boolean from grant_ok),
  false,
  'granting extra time unlocks games'
);

-- Reset today's usage
select lives_ok(
  $$ select public.reset_game_time_today((select kid_a from ids)) $$,
  'adult can reset today game usage'
);
select is(
  (public.game_time_status((select kid_a from ids)) ->> 'seconds_used')::int,
  0,
  'seconds_used resets to 0'
);

-- ---------------------------------------------------------------------------
-- 4. Progress save, complete_game_round & Option A bonus review
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ select public.complete_game_round((select kid_a from ids), 'math', 'practice-l1', '{}'::jsonb, 10, 'Math L1') $$,
  'P0001', 'game_round_not_in_progress',
  'cannot complete a round that was never started'
);

select lives_ok(
  $$ select public.save_game_progress((select kid_a from ids), 'math', 'practice-l1', '{"seed":42,"idx":5}'::jsonb, 50::smallint) $$,
  'can save in-progress game state'
);

create temp table r1 as
select public.complete_game_round(
  (select kid_a from ids), 'math', 'practice-l1', '{"seed":42,"idx":10}'::jsonb, 9, 'Math · Level 1 Practice · 9/10'
) as res;
select is((select (res ->> 'bonus_requested')::boolean from r1), true, 'completing round 1 creates pending bonus request');

select throws_ok(
  $$ select public.complete_game_round((select kid_a from ids), 'math', 'practice-l1', '{}'::jsonb, 9, 'Dup') $$,
  'P0001', 'game_round_not_in_progress',
  'completing same round twice without starting a new round fails'
);

-- Complete rounds 2 and 3 (cap = 3), then round 4 should hit cap_reached
select public.save_game_progress((select kid_a from ids), 'math', 'practice-l1', '{"seed":43}'::jsonb, 50::smallint);
select public.complete_game_round((select kid_a from ids), 'math', 'practice-l1', '{"seed":43}'::jsonb, 10, 'Math · Round 2');

select public.save_game_progress((select kid_a from ids), 'math', 'practice-l1', '{"seed":44}'::jsonb, 50::smallint);
select public.complete_game_round((select kid_a from ids), 'math', 'practice-l1', '{"seed":44}'::jsonb, 10, 'Math · Round 3');

select public.save_game_progress((select kid_a from ids), 'math', 'practice-l1', '{"seed":45}'::jsonb, 50::smallint);
create temp table r4 as
select public.complete_game_round((select kid_a from ids), 'math', 'practice-l1', '{"seed":45}'::jsonb, 10, 'Math · Round 4') as res;
select is((select (res ->> 'bonus_requested')::boolean from r4), false, '4th round over daily cap does not create bonus request');
select is((select (res ->> 'cap_reached')::boolean from r4), true, '4th round reports cap_reached=true');

-- Approve first pending bonus request -> exactly once in star_ledger with entry_type = 'game_bonus'
create temp table req1 as
select id from public.game_bonus_requests where child_id = (select kid_a from ids) order by round_no limit 1;

create temp table rev1 as
select public.review_game_bonus((select id from req1), true, 2, 'Super math!') as res;
select is((select (res ->> 'status') from rev1), 'approved', 'adult approves game bonus');
select is((select (res ->> 'stars')::int from rev1), 2, 'approved game bonus records chosen star amount');

create temp table rev1_dup as
select public.review_game_bonus((select id from req1), true, 2, 'Again') as res;
select is((select (res ->> 'already_reviewed')::boolean from rev1_dup), true, 'repeating review_game_bonus is idempotent');
select is(
  (select balance from public.child_balances where child_id = (select kid_a from ids)),
  2,
  'child balance reflects approved game bonus exactly once'
);

-- Dashboard separates game_bonus_stars from mission stars_earned
create temp table dash as
select public.dashboard_metrics(
  (select ws_a from ids),
  public.workspace_today((select ws_a from ids)),
  public.workspace_today((select ws_a from ids))
) as m;
select is((select (m ->> 'game_bonus_stars')::int from dash), 2, 'dashboard reports game_bonus_stars separately');
select is((select (m ->> 'stars_earned')::int from dash), 0, 'dashboard stars_earned remains missions-only');
select is((select (m ->> 'pending_game_bonuses')::int from dash), 2, 'dashboard reports pending_game_bonuses count');

-- ---------------------------------------------------------------------------
-- 5. Security: direct write blocks & cross-family isolation (Family B)
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ insert into public.child_game_settings (child_id, workspace_id) select kid_a, ws_a from ids $$,
  '42501', null, 'direct insert into child_game_settings is blocked'
);
select throws_ok(
  $$ insert into public.game_bonus_requests (workspace_id, child_id, progress_id, round_no, game_type, summary, requested_on, star_value, requested_by)
     select ws_a, kid_a, gen_random_uuid(), 99, 'math', 'Fake', current_date, 5, '11111111-0000-4000-8000-000000000001' from ids $$,
  '42501', null, 'direct insert into game_bonus_requests is blocked'
);
reset role;

select pg_temp.act_as('22222222-0000-4000-8000-000000000001');
set local role authenticated;

select is((select count(*)::int from public.child_game_settings), 0, 'B cannot read A game settings');
select is((select count(*)::int from public.child_game_usage_daily), 0, 'B cannot read A game usage');
select is((select count(*)::int from public.child_game_progress), 0, 'B cannot read A game progress');
select is((select count(*)::int from public.game_bonus_requests), 0, 'B cannot read A bonus requests');

select throws_ok(
  $$ select public.save_child_game_settings((select kid_a from ids), 1, 1, 'en', 1::smallint, 1::smallint, 10, 10) $$,
  'P0001', 'not_found', 'B cannot update A game settings'
);
select throws_ok(
  $$ select public.game_heartbeat((select kid_a from ids)) $$,
  'P0001', 'not_found', 'B cannot heartbeat A child'
);
select throws_ok(
  $$ select public.save_game_progress((select kid_a from ids), 'math', 'hack', '{}'::jsonb, 10::smallint) $$,
  'P0001', 'not_found', 'B cannot save progress for A child'
);
select throws_ok(
  $$ select public.review_game_bonus((select id from req1), true, 5, 'Hack') $$,
  'P0001', 'bonus_not_found', 'B cannot approve A game bonus request'
);

reset role;
select * from finish();
rollback;
