-- Database tests: tenant isolation (RLS), exactly-once awards, overspend protection,
-- ledger immutability, and timezone-aware dashboard boundaries.
-- Run with:  npx supabase test db
begin;
create extension if not exists pgtap with schema extensions;
select plan(29);

-- ---------------------------------------------------------------------------
-- Fixtures: two families, each with one adult and one child
-- ---------------------------------------------------------------------------
insert into auth.users (instance_id, id, aud, role, email, encrypted_password, email_confirmed_at,
  raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values
  ('00000000-0000-0000-0000-000000000000', 'aaaaaaaa-0000-4000-8000-000000000001', 'authenticated',
   'authenticated', 'a@test.local', '', now(), '{}', '{}', now(), now()),
  ('00000000-0000-0000-0000-000000000000', 'bbbbbbbb-0000-4000-8000-000000000001', 'authenticated',
   'authenticated', 'b@test.local', '', now(), '{}', '{}', now(), now());

create function pg_temp.act_as(p_user uuid) returns void language sql as $$
  select set_config('request.jwt.claims',
    json_build_object('sub', p_user, 'role', 'authenticated')::text, true);
$$;

-- Family A
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
set local role authenticated;
select lives_ok(
  $$ select public.create_family('Family A', 'America/Toronto', '1234') $$,
  'adult A can create a family');
select throws_ok(
  $$ select public.create_family('Second', 'America/Toronto', '1234') $$,
  'P0001', 'already_has_workspace', 'one family per adult in the MVP');
reset role;

-- Family B
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000001');
set local role authenticated;
select lives_ok(
  $$ select public.create_family('Family B', 'UTC', '9999') $$,
  'adult B can create a family');
reset role;

create temp table ids as
select
  (select workspace_id from public.workspace_members where user_id = 'aaaaaaaa-0000-4000-8000-000000000001') as ws_a,
  (select workspace_id from public.workspace_members where user_id = 'bbbbbbbb-0000-4000-8000-000000000001') as ws_b;
grant select on ids to authenticated;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
set local role authenticated;
insert into public.child_profiles (workspace_id, display_name) select ws_a, 'Kid A' from ids;
reset role;

select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000001');
set local role authenticated;
insert into public.child_profiles (workspace_id, display_name) select ws_b, 'Kid B' from ids;
reset role;

alter table ids add column kid_a uuid, add column kid_b uuid;
update ids set
  kid_a = (select id from public.child_profiles where display_name = 'Kid A'),
  kid_b = (select id from public.child_profiles where display_name = 'Kid B');

-- ---------------------------------------------------------------------------
-- Tenant isolation
-- ---------------------------------------------------------------------------
select pg_temp.act_as('bbbbbbbb-0000-4000-8000-000000000001');
set local role authenticated;

select is((select count(*)::int from public.child_profiles), 1, 'B sees only their own child');
select is((select count(*)::int from public.workspaces), 1, 'B sees only their own workspace');
select throws_ok(
  $$ insert into public.child_profiles (workspace_id, display_name) select ws_a, 'Intruder' from ids $$,
  '42501', null, 'B cannot add a child to family A');
select is_empty(
  $$ update public.child_profiles set display_name = 'Hacked' where id = (select kid_a from ids) returning id $$,
  'B cannot rename a child in family A');
select throws_ok(
  $$ select public.save_mission(p_workspace => (select ws_a from ids), p_title => 'Steal',
       p_description => '', p_star_value => 5, p_recurrence => 'once', p_weekdays => '{}',
       p_start_on => current_date, p_is_active => true, p_child_ids => array[(select kid_a from ids)]) $$,
  'P0001', 'not_found', 'B cannot create missions in family A');
select throws_ok(
  $$ select public.save_mission(p_workspace => (select ws_b from ids), p_title => 'Mixed',
       p_description => '', p_star_value => 5, p_recurrence => 'once', p_weekdays => '{}',
       p_start_on => current_date, p_is_active => true, p_child_ids => array[(select kid_a from ids)]) $$,
  'P0001', 'invalid_child', 'B cannot assign a mission to a child from family A');
select throws_ok(
  $$ select public.adjust_stars((select kid_a from ids), 50, 'gift') $$,
  'P0001', 'not_found', 'B cannot adjust stars for a child in family A');
select throws_ok(
  $$ select public.verify_parent_pin((select ws_a from ids), '1234') $$,
  'P0001', 'not_found', 'B cannot test PINs for family A');
select throws_ok(
  $$ insert into public.star_ledger (workspace_id, child_id, entry_type, amount, created_by)
     select ws_b, kid_b, 'adjustment', 100, 'bbbbbbbb-0000-4000-8000-000000000001' from ids $$,
  '42501', null, 'adults cannot write ledger rows directly');
reset role;

-- ---------------------------------------------------------------------------
-- Mission → submission → approval (exactly once)
-- ---------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
set local role authenticated;

create temp table m as
select public.save_mission(p_workspace => ws_a, p_title => 'Tidy room', p_description => '',
  p_star_value => 7, p_recurrence => 'once', p_weekdays => '{}',
  p_start_on => public.workspace_today(ws_a), p_is_active => true, p_child_ids => array[kid_a]) as mission_id
from ids;

select is(
  (select count(*)::int from public.mission_assignments where mission_id = (select mission_id from m)),
  1, 'saving a mission due today creates an assignment');

create temp table s as
select public.submit_assignment(
  (select id from public.mission_assignments where mission_id = (select mission_id from m))
) as submission_id;

select throws_ok(
  $$ select public.submit_assignment(
       (select id from public.mission_assignments where mission_id = (select mission_id from m))) $$,
  'P0001', 'assignment_not_open', 'an assignment cannot be submitted twice');

select is(
  (select public.review_submission((select submission_id from s), true) ->> 'stars'),
  '7', 'approval awards the mission star value');
select is(
  (select public.review_submission((select submission_id from s), true, 50) ->> 'already_reviewed'),
  'true', 'a second approval is reported as already reviewed');
select is(
  (select balance from public.child_balances where child_id = (select kid_a from ids)),
  7, 'repeat approval does not award stars twice');
select is(
  (select count(*)::int from public.star_ledger where submission_id = (select submission_id from s)),
  1, 'exactly one ledger entry per approved submission');
reset role;

-- ---------------------------------------------------------------------------
-- Rewards: insufficient balance and no overspend
-- ---------------------------------------------------------------------------
select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
set local role authenticated;

insert into public.rewards (workspace_id, title, star_cost) select ws_a, 'Big prize', 100 from ids;
insert into public.rewards (workspace_id, title, star_cost) select ws_a, 'Small prize', 5 from ids;

select throws_ok(
  $$ select public.request_redemption(
       (select id from public.rewards where title = 'Big prize'), (select kid_a from ids)) $$,
  'P0001', 'insufficient_stars', 'cannot request a reward that costs more than the balance');

create temp table r as
select (public.request_redemption(
  (select id from public.rewards where title = 'Small prize'), (select kid_a from ids)) ->> 'id')::uuid as id;

select throws_ok(
  $$ select public.request_redemption(
       (select id from public.rewards where title = 'Small prize'), (select kid_a from ids)) $$,
  'P0001', 'insufficient_stars', 'stars held by a pending request cannot be requested again');

select is(
  (select public.review_redemption((select id from r), true) ->> 'status'),
  'approved', 'adult approves the redemption');
select is(
  (select public.review_redemption((select id from r), true) ->> 'already_reviewed'),
  'true', 'second approval of the same redemption is a no-op');
select is(
  (select balance from public.child_balances where child_id = (select kid_a from ids)),
  2, 'balance reflects exactly one spend');

select throws_ok(
  $$ select public.adjust_stars((select kid_a from ids), -10, 'oops') $$,
  'P0001', 'insufficient_stars', 'adjustments cannot make a balance negative');
reset role;

-- ---------------------------------------------------------------------------
-- Ledger is append-only, even for the table owner
-- ---------------------------------------------------------------------------
select throws_ok(
  $$ update public.star_ledger set amount = 1000 $$,
  '42501', null, 'ledger rows cannot be updated');
select throws_ok(
  $$ delete from public.star_ledger $$,
  '42501', null, 'ledger rows cannot be deleted');

-- ---------------------------------------------------------------------------
-- Dashboard date boundaries use the workspace timezone (America/Toronto)
-- ---------------------------------------------------------------------------
-- 2026-01-15 04:59 UTC is 2026-01-14 23:59 in Toronto; 05:00 UTC is 2026-01-15 00:00.
insert into public.star_ledger (workspace_id, child_id, entry_type, amount, reason, created_by, created_at)
select ws_a, kid_a, 'adjustment', 3, 'late evening', 'aaaaaaaa-0000-4000-8000-000000000001',
       '2026-01-15 04:59:00+00' from ids;
insert into public.star_ledger (workspace_id, child_id, entry_type, amount, reason, created_by, created_at)
select ws_a, kid_a, 'adjustment', 4, 'just after midnight', 'aaaaaaaa-0000-4000-8000-000000000001',
       '2026-01-15 05:00:00+00' from ids;

select pg_temp.act_as('aaaaaaaa-0000-4000-8000-000000000001');
set local role authenticated;
select is(
  (select (public.dashboard_metrics(ws_a, '2026-01-14', '2026-01-14') ->> 'stars_adjusted')::int from ids),
  3, 'an entry at 23:59 local time belongs to that local day');
select is(
  (select (public.dashboard_metrics(ws_a, '2026-01-15', '2026-01-15') ->> 'stars_adjusted')::int from ids),
  4, 'an entry at 00:00 local time belongs to the next local day');
select throws_ok(
  $$ select public.dashboard_metrics((select ws_b from ids), '2026-01-01', '2026-01-31') $$,
  'P0001', 'not_found', 'A cannot read dashboard metrics for family B');
reset role;

select * from finish();
rollback;
