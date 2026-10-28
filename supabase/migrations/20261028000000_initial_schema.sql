-- Mission Stars — initial schema
--
-- Security model
--   * Every workspace-owned table has RLS enabled. Authenticated adults can read rows
--     in workspaces they belong to.
--   * Simple catalogue tables (child_profiles, rewards) accept direct inserts/updates
--     under RLS. Everything that affects stars or review state (missions, assignments,
--     submissions, ledger, redemptions) is written only through SECURITY DEFINER
--     functions below, which verify membership and run inside one transaction.
--   * Composite foreign keys (id, workspace_id) make cross-workspace references
--     impossible at the database level.
--   * star_ledger is append-only. Balances are always derived from it.

create extension if not exists pgcrypto with schema extensions;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------

create type public.workspace_type as enum ('family', 'school', 'daycare');
create type public.member_role as enum ('owner', 'guardian');
create type public.mission_recurrence as enum ('once', 'daily', 'weekly');
create type public.assignment_status as enum ('open', 'submitted', 'approved', 'cancelled');
create type public.review_status as enum ('pending', 'approved', 'declined');
create type public.ledger_entry_type as enum ('earn', 'spend', 'adjustment', 'reversal');
create type public.redemption_status as enum ('pending', 'approved', 'declined', 'cancelled');

-- ---------------------------------------------------------------------------
-- Generic trigger helpers
-- ---------------------------------------------------------------------------

create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '' check (char_length(display_name) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspaces (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(btrim(name)) between 1 and 80),
  workspace_type public.workspace_type not null default 'family',
  timezone text not null default 'UTC',
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.workspace_members (
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  role public.member_role not null default 'guardian',
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id)
);
create index workspace_members_user_idx on public.workspace_members (user_id);

-- Secrets for a workspace. RLS is enabled with no policies and no grants, so it is
-- reachable only through the SECURITY DEFINER PIN functions.
create table public.workspace_private (
  workspace_id uuid primary key references public.workspaces (id) on delete cascade,
  parent_pin_hash text,
  failed_pin_attempts integer not null default 0,
  pin_locked_until timestamptz
);

create table public.child_profiles (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  display_name text not null check (char_length(btrim(display_name)) between 1 and 40),
  avatar text not null default '⭐' check (char_length(avatar) <= 16),
  color text not null default 'sky'
    check (color in ('sky', 'grape', 'mint', 'sun', 'coral', 'berry')),
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id)
);
create index child_profiles_workspace_idx on public.child_profiles (workspace_id);

create table public.missions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 500),
  star_value integer not null check (star_value between 1 and 100),
  recurrence public.mission_recurrence not null default 'once',
  -- 0 = Sunday … 6 = Saturday (Postgres extract(dow)). Used only for weekly missions.
  weekdays smallint[] not null default '{}'
    check (weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]),
  start_on date not null,
  end_on date,
  is_active boolean not null default true,
  archived_at timestamptz,
  created_by uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id),
  check (end_on is null or end_on >= start_on),
  check (recurrence <> 'weekly' or cardinality(weekdays) > 0)
);
create index missions_workspace_idx on public.missions (workspace_id);

-- Which children a mission is assigned to.
create table public.mission_children (
  mission_id uuid not null,
  child_id uuid not null,
  workspace_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (mission_id, child_id),
  foreign key (mission_id, workspace_id) references public.missions (id, workspace_id) on delete cascade,
  foreign key (child_id, workspace_id) references public.child_profiles (id, workspace_id) on delete cascade
);
create index mission_children_child_idx on public.mission_children (child_id);

-- A dated occurrence of a mission for one child. Completion is tracked here, never
-- on the mission template.
create table public.mission_assignments (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  mission_id uuid not null,
  child_id uuid not null,
  due_on date not null,
  star_value integer not null check (star_value between 0 and 100),
  status public.assignment_status not null default 'open',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (mission_id, child_id, due_on),
  unique (id, workspace_id),
  foreign key (mission_id, workspace_id) references public.missions (id, workspace_id),
  foreign key (child_id, workspace_id) references public.child_profiles (id, workspace_id)
);
create index mission_assignments_workspace_due_idx on public.mission_assignments (workspace_id, due_on);
create index mission_assignments_child_due_idx on public.mission_assignments (child_id, due_on);

create table public.mission_submissions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  assignment_id uuid not null,
  child_id uuid not null,
  status public.review_status not null default 'pending',
  submitted_by uuid not null,
  submitted_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  feedback text check (char_length(feedback) <= 300),
  stars_awarded integer check (stars_awarded between 0 and 100),
  unique (id, workspace_id),
  foreign key (assignment_id, workspace_id) references public.mission_assignments (id, workspace_id),
  foreign key (child_id, workspace_id) references public.child_profiles (id, workspace_id)
);
-- At most one open submission and at most one approval per assignment.
create unique index mission_submissions_one_pending
  on public.mission_submissions (assignment_id) where status = 'pending';
create unique index mission_submissions_one_approved
  on public.mission_submissions (assignment_id) where status = 'approved';
create index mission_submissions_workspace_status_idx
  on public.mission_submissions (workspace_id, status, reviewed_at);

create table public.rewards (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null references public.workspaces (id) on delete cascade,
  title text not null check (char_length(btrim(title)) between 1 and 80),
  description text not null default '' check (char_length(description) <= 300),
  star_cost integer not null check (star_cost between 1 and 10000),
  requires_approval boolean not null default true,
  is_active boolean not null default true,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, workspace_id)
);
create index rewards_workspace_idx on public.rewards (workspace_id);

create table public.reward_redemptions (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  reward_id uuid not null,
  child_id uuid not null,
  -- Cost is copied at request time so later price edits don't change history.
  star_cost integer not null check (star_cost > 0),
  status public.redemption_status not null default 'pending',
  requested_by uuid not null,
  requested_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  note text check (char_length(note) <= 300),
  unique (id, workspace_id),
  foreign key (reward_id, workspace_id) references public.rewards (id, workspace_id),
  foreign key (child_id, workspace_id) references public.child_profiles (id, workspace_id)
);
create index reward_redemptions_workspace_status_idx
  on public.reward_redemptions (workspace_id, status, reviewed_at);
create index reward_redemptions_child_idx on public.reward_redemptions (child_id);

-- Append-only star ledger. Positive amounts add stars; negative amounts remove them.
create table public.star_ledger (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  child_id uuid not null,
  entry_type public.ledger_entry_type not null,
  amount integer not null check (amount <> 0),
  -- Each submission/redemption can produce at most one ledger entry.
  submission_id uuid unique references public.mission_submissions (id),
  redemption_id uuid unique references public.reward_redemptions (id),
  reverses_entry_id uuid unique references public.star_ledger (id),
  reason text not null default '' check (char_length(reason) <= 200),
  created_by uuid not null,
  created_at timestamptz not null default now(),
  foreign key (child_id, workspace_id) references public.child_profiles (id, workspace_id),
  check (entry_type <> 'earn' or (amount > 0 and submission_id is not null)),
  check (entry_type <> 'spend' or (amount < 0 and redemption_id is not null)),
  check (entry_type <> 'reversal' or reverses_entry_id is not null)
);
create index star_ledger_workspace_created_idx on public.star_ledger (workspace_id, created_at);
create index star_ledger_child_created_idx on public.star_ledger (child_id, created_at desc);

-- ---------------------------------------------------------------------------
-- Integrity triggers
-- ---------------------------------------------------------------------------

create function public.prevent_ledger_mutation()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'star_ledger is append-only; create a compensating entry instead'
    using errcode = '42501';
end;
$$;

create trigger star_ledger_no_update
  before update or delete on public.star_ledger
  for each row execute function public.prevent_ledger_mutation();

create trigger star_ledger_no_truncate
  before truncate on public.star_ledger
  for each statement execute function public.prevent_ledger_mutation();

create function public.validate_workspace_timezone()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not exists (select 1 from pg_catalog.pg_timezone_names where name = new.timezone) then
    raise exception 'invalid_timezone' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger workspaces_validate_timezone
  before insert or update of timezone on public.workspaces
  for each row execute function public.validate_workspace_timezone();

create trigger profiles_updated_at before update on public.profiles
  for each row execute function public.set_updated_at();
create trigger workspaces_updated_at before update on public.workspaces
  for each row execute function public.set_updated_at();
create trigger child_profiles_updated_at before update on public.child_profiles
  for each row execute function public.set_updated_at();
create trigger missions_updated_at before update on public.missions
  for each row execute function public.set_updated_at();
create trigger mission_assignments_updated_at before update on public.mission_assignments
  for each row execute function public.set_updated_at();
create trigger rewards_updated_at before update on public.rewards
  for each row execute function public.set_updated_at();

-- Create a profile row for each new auth user.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'display_name', ''), 80));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Authorization helpers (used by RLS policies and domain functions)
-- ---------------------------------------------------------------------------

create function public.is_workspace_member(p_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = p_workspace and m.user_id = (select auth.uid())
  );
$$;

create function public.is_workspace_owner(p_workspace uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.workspace_members m
    where m.workspace_id = p_workspace
      and m.user_id = (select auth.uid())
      and m.role = 'owner'
  );
$$;

create function public.shares_workspace_with(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.workspace_members me
    join public.workspace_members other on other.workspace_id = me.workspace_id
    where me.user_id = (select auth.uid()) and other.user_id = p_user
  );
$$;

-- "Today" in the workspace's configured timezone.
create function public.workspace_today(p_workspace uuid)
returns date
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone w.timezone)::date from public.workspaces w where w.id = p_workspace;
$$;

create function public.mission_occurs_on(p_mission public.missions, p_day date)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_day >= p_mission.start_on
    and (p_mission.end_on is null or p_day <= p_mission.end_on)
    and case p_mission.recurrence
      when 'once' then p_day = p_mission.start_on
      when 'daily' then true
      when 'weekly' then extract(dow from p_day)::smallint = any (p_mission.weekdays)
    end;
$$;

-- Internal: current balance of a child (no auth check; callers must check).
create function public.child_balance_internal(p_child uuid)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select coalesce(sum(amount), 0)::integer from public.star_ledger where child_id = p_child;
$$;

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.workspaces enable row level security;
alter table public.workspace_members enable row level security;
alter table public.workspace_private enable row level security;
alter table public.child_profiles enable row level security;
alter table public.missions enable row level security;
alter table public.mission_children enable row level security;
alter table public.mission_assignments enable row level security;
alter table public.mission_submissions enable row level security;
alter table public.rewards enable row level security;
alter table public.reward_redemptions enable row level security;
alter table public.star_ledger enable row level security;

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or public.shares_workspace_with(id));
create policy profiles_update on public.profiles for update to authenticated
  using (id = (select auth.uid())) with check (id = (select auth.uid()));

create policy workspaces_select on public.workspaces for select to authenticated
  using (public.is_workspace_member(id));
create policy workspaces_update on public.workspaces for update to authenticated
  using (public.is_workspace_owner(id)) with check (public.is_workspace_owner(id));

create policy workspace_members_select on public.workspace_members for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy child_profiles_select on public.child_profiles for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy child_profiles_insert on public.child_profiles for insert to authenticated
  with check (public.is_workspace_member(workspace_id));
create policy child_profiles_update on public.child_profiles for update to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy missions_select on public.missions for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy mission_children_select on public.mission_children for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy mission_assignments_select on public.mission_assignments for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy mission_submissions_select on public.mission_submissions for select to authenticated
  using (public.is_workspace_member(workspace_id));

create policy rewards_select on public.rewards for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy rewards_insert on public.rewards for insert to authenticated
  with check (public.is_workspace_member(workspace_id));
create policy rewards_update on public.rewards for update to authenticated
  using (public.is_workspace_member(workspace_id))
  with check (public.is_workspace_member(workspace_id));

create policy reward_redemptions_select on public.reward_redemptions for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy star_ledger_select on public.star_ledger for select to authenticated
  using (public.is_workspace_member(workspace_id));

-- Balance per child, derived from the ledger. security_invoker keeps RLS in force.
create view public.child_balances
with (security_invoker = true)
as
  select c.id as child_id, c.workspace_id, coalesce(sum(l.amount), 0)::integer as balance
  from public.child_profiles c
  left join public.star_ledger l on l.child_id = c.id
  group by c.id, c.workspace_id;

-- ---------------------------------------------------------------------------
-- Triggers that depend on helpers
-- ---------------------------------------------------------------------------

-- Archiving a child cancels their open assignments from today onward.
create function public.on_child_archived()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.archived_at is not null and old.archived_at is null then
    update public.mission_assignments
       set status = 'cancelled'
     where child_id = new.id
       and status = 'open'
       and due_on >= public.workspace_today(new.workspace_id);
  end if;
  return new;
end;
$$;

create trigger child_profiles_archived
  after update of archived_at on public.child_profiles
  for each row execute function public.on_child_archived();

-- ---------------------------------------------------------------------------
-- Domain functions
-- ---------------------------------------------------------------------------

create function public.create_family(
  p_name text,
  p_timezone text,
  p_parent_pin text,
  p_display_name text default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_workspace uuid;
begin
  if v_user is null then
    raise exception 'not_authenticated' using errcode = '42501';
  end if;
  -- MVP: one family workspace per adult keeps active-workspace resolution simple.
  if exists (select 1 from public.workspace_members where user_id = v_user) then
    raise exception 'already_has_workspace';
  end if;
  if p_parent_pin is null or p_parent_pin !~ '^[0-9]{4,6}$' then
    raise exception 'invalid_pin';
  end if;

  insert into public.workspaces (name, workspace_type, timezone, created_by)
  values (btrim(p_name), 'family', p_timezone, v_user)
  returning id into v_workspace;

  insert into public.workspace_members (workspace_id, user_id, role)
  values (v_workspace, v_user, 'owner');

  insert into public.workspace_private (workspace_id, parent_pin_hash)
  values (v_workspace, extensions.crypt(p_parent_pin, extensions.gen_salt('bf')));

  if p_display_name is not null and btrim(p_display_name) <> '' then
    update public.profiles set display_name = left(btrim(p_display_name), 80) where id = v_user;
  end if;

  return v_workspace;
end;
$$;

create function public.set_parent_pin(p_workspace uuid, p_parent_pin text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_workspace_member(p_workspace) then
    raise exception 'not_found';
  end if;
  if p_parent_pin is null or p_parent_pin !~ '^[0-9]{4,6}$' then
    raise exception 'invalid_pin';
  end if;
  insert into public.workspace_private (workspace_id, parent_pin_hash)
  values (p_workspace, extensions.crypt(p_parent_pin, extensions.gen_salt('bf')))
  on conflict (workspace_id) do update
    set parent_pin_hash = excluded.parent_pin_hash,
        failed_pin_attempts = 0,
        pin_locked_until = null;
end;
$$;

-- Returns {"ok": bool, "locked_until": timestamptz|null}. Five wrong attempts lock
-- the PIN for five minutes. A PIN is a convenience lock for a shared device, not
-- strong authentication.
create function public.verify_parent_pin(p_workspace uuid, p_parent_pin text)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_row public.workspace_private;
begin
  if not public.is_workspace_member(p_workspace) then
    raise exception 'not_found';
  end if;

  select * into v_row from public.workspace_private where workspace_id = p_workspace for update;
  if not found or v_row.parent_pin_hash is null then
    return jsonb_build_object('ok', false, 'locked_until', null, 'no_pin', true);
  end if;

  if v_row.pin_locked_until is not null and v_row.pin_locked_until > now() then
    return jsonb_build_object('ok', false, 'locked_until', v_row.pin_locked_until);
  end if;

  if extensions.crypt(coalesce(p_parent_pin, ''), v_row.parent_pin_hash) = v_row.parent_pin_hash then
    update public.workspace_private
       set failed_pin_attempts = 0, pin_locked_until = null
     where workspace_id = p_workspace;
    return jsonb_build_object('ok', true, 'locked_until', null);
  end if;

  if v_row.failed_pin_attempts + 1 >= 5 then
    update public.workspace_private
       set failed_pin_attempts = 0, pin_locked_until = now() + interval '5 minutes'
     where workspace_id = p_workspace;
    return jsonb_build_object('ok', false, 'locked_until', now() + interval '5 minutes');
  end if;

  update public.workspace_private
     set failed_pin_attempts = failed_pin_attempts + 1
   where workspace_id = p_workspace;
  return jsonb_build_object('ok', false, 'locked_until', null);
end;
$$;

-- Materialize dated assignments for active missions between two dates (inclusive),
-- never beyond today in the workspace timezone and never before the child was
-- linked to the mission (so editing a mission does not create back-dated chores).
create function public.ensure_assignments(p_workspace uuid, p_from date, p_to date)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_to date;
  v_from date;
begin
  if not public.is_workspace_member(p_workspace) then
    raise exception 'not_found';
  end if;
  select timezone into v_tz from public.workspaces where id = p_workspace;
  v_to := least(p_to, (now() at time zone v_tz)::date);
  v_from := greatest(p_from, v_to - 366);
  if v_to < v_from then
    return;
  end if;

  insert into public.mission_assignments (workspace_id, mission_id, child_id, due_on, star_value)
  select m.workspace_id, m.id, mc.child_id, d.day, m.star_value
  from public.missions m
  join public.mission_children mc on mc.mission_id = m.id
  join public.child_profiles c on c.id = mc.child_id and c.archived_at is null
  cross join lateral (
    select gs::date as day
    from generate_series(
      greatest(v_from, m.start_on, (mc.created_at at time zone v_tz)::date)::timestamp,
      least(v_to, coalesce(m.end_on, v_to))::timestamp,
      interval '1 day'
    ) gs
  ) d
  where m.workspace_id = p_workspace
    and m.is_active
    and m.archived_at is null
    and public.mission_occurs_on(m, d.day)
  on conflict (mission_id, child_id, due_on) do nothing;
end;
$$;

-- Create or update a mission and its child assignments atomically.
create function public.save_mission(
  p_workspace uuid,
  p_title text,
  p_description text,
  p_star_value integer,
  p_recurrence public.mission_recurrence,
  p_weekdays smallint[],
  p_start_on date,
  p_is_active boolean,
  p_child_ids uuid[],
  p_mission uuid default null,  -- null creates a new mission
  p_end_on date default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid := p_mission;
  v_today date;
  v_mission public.missions;
begin
  if not public.is_workspace_member(p_workspace) then
    raise exception 'not_found';
  end if;
  if coalesce(cardinality(p_child_ids), 0) = 0 then
    raise exception 'no_children_selected';
  end if;
  if exists (
    select 1 from unnest(p_child_ids) as cid
    where not exists (
      select 1 from public.child_profiles c
      where c.id = cid and c.workspace_id = p_workspace and c.archived_at is null
    )
  ) then
    raise exception 'invalid_child';
  end if;

  if v_id is null then
    insert into public.missions (
      workspace_id, title, description, star_value, recurrence, weekdays,
      start_on, end_on, is_active, created_by
    ) values (
      p_workspace, btrim(p_title), coalesce(p_description, ''), p_star_value, p_recurrence,
      case when p_recurrence = 'weekly' then coalesce(p_weekdays, '{}') else '{}' end,
      p_start_on, p_end_on, coalesce(p_is_active, true), auth.uid()
    ) returning id into v_id;
  else
    update public.missions set
      title = btrim(p_title),
      description = coalesce(p_description, ''),
      star_value = p_star_value,
      recurrence = p_recurrence,
      weekdays = case when p_recurrence = 'weekly' then coalesce(p_weekdays, '{}') else '{}' end,
      start_on = p_start_on,
      end_on = p_end_on,
      is_active = coalesce(p_is_active, true)
    where id = v_id and workspace_id = p_workspace and archived_at is null;
    if not found then
      raise exception 'not_found';
    end if;
  end if;

  delete from public.mission_children
   where mission_id = v_id and not (child_id = any (p_child_ids));
  insert into public.mission_children (mission_id, child_id, workspace_id)
  select v_id, cid, p_workspace from unnest(p_child_ids) as cid
  on conflict (mission_id, child_id) do nothing;

  -- Re-align open assignments from today onward with the new definition.
  select * into v_mission from public.missions where id = v_id;
  v_today := public.workspace_today(p_workspace);

  update public.mission_assignments a
     set status = 'cancelled'
   where a.mission_id = v_id
     and a.status = 'open'
     and a.due_on >= v_today
     and (
       not v_mission.is_active
       or not public.mission_occurs_on(v_mission, a.due_on)
       or not exists (
         select 1 from public.mission_children mc
         where mc.mission_id = v_id and mc.child_id = a.child_id
       )
     );

  update public.mission_assignments a
     set star_value = v_mission.star_value
   where a.mission_id = v_id and a.status = 'open' and a.due_on >= v_today;

  perform public.ensure_assignments(p_workspace, v_today, v_today);
  return v_id;
end;
$$;

create function public.archive_mission(p_mission uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workspace uuid;
begin
  select workspace_id into v_workspace from public.missions where id = p_mission;
  if v_workspace is null or not public.is_workspace_member(v_workspace) then
    raise exception 'not_found';
  end if;
  update public.missions set archived_at = now(), is_active = false
   where id = p_mission and archived_at is null;
  update public.mission_assignments
     set status = 'cancelled'
   where mission_id = p_mission
     and status = 'open'
     and due_on >= public.workspace_today(v_workspace);
end;
$$;

-- A child (via the adult-controlled child view) marks an assignment as done.
create function public.submit_assignment(p_assignment uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_assignment public.mission_assignments;
  v_submission uuid;
begin
  select * into v_assignment from public.mission_assignments where id = p_assignment for update;
  if not found or not public.is_workspace_member(v_assignment.workspace_id) then
    raise exception 'not_found';
  end if;
  if v_assignment.status <> 'open' then
    raise exception 'assignment_not_open';
  end if;
  if v_assignment.due_on > public.workspace_today(v_assignment.workspace_id) then
    raise exception 'not_due_yet';
  end if;

  insert into public.mission_submissions (workspace_id, assignment_id, child_id, submitted_by)
  values (v_assignment.workspace_id, v_assignment.id, v_assignment.child_id, auth.uid())
  returning id into v_submission;

  update public.mission_assignments set status = 'submitted' where id = v_assignment.id;
  return v_submission;
end;
$$;

-- Approve or decline a submission. Idempotent: a submission that has already been
-- reviewed is returned unchanged and never awards stars twice.
create function public.review_submission(
  p_submission uuid,
  p_approve boolean,
  p_stars integer default null,
  p_feedback text default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_sub public.mission_submissions;
  v_assignment public.mission_assignments;
  v_title text;
  v_stars integer;
begin
  select * into v_sub from public.mission_submissions where id = p_submission for update;
  if not found or not public.is_workspace_member(v_sub.workspace_id) then
    raise exception 'not_found';
  end if;
  if v_sub.status <> 'pending' then
    return jsonb_build_object(
      'status', v_sub.status, 'already_reviewed', true,
      'stars', coalesce(v_sub.stars_awarded, 0)
    );
  end if;

  select * into v_assignment from public.mission_assignments
   where id = v_sub.assignment_id for update;

  if p_approve then
    v_stars := coalesce(p_stars, v_assignment.star_value);
    if v_stars < 0 or v_stars > 100 then
      raise exception 'invalid_star_value';
    end if;
    select title into v_title from public.missions where id = v_assignment.mission_id;

    update public.mission_submissions
       set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now(),
           feedback = nullif(btrim(coalesce(p_feedback, '')), ''), stars_awarded = v_stars
     where id = v_sub.id;
    update public.mission_assignments set status = 'approved' where id = v_assignment.id;

    if v_stars > 0 then
      insert into public.star_ledger (
        workspace_id, child_id, entry_type, amount, submission_id, reason, created_by
      ) values (
        v_sub.workspace_id, v_sub.child_id, 'earn', v_stars, v_sub.id, left(v_title, 200), auth.uid()
      );
    end if;
    return jsonb_build_object('status', 'approved', 'already_reviewed', false, 'stars', v_stars);
  end if;

  -- Declined: record feedback and reopen the assignment so the child can try again.
  update public.mission_submissions
     set status = 'declined', reviewed_by = auth.uid(), reviewed_at = now(),
         feedback = nullif(btrim(coalesce(p_feedback, '')), ''), stars_awarded = 0
   where id = v_sub.id;
  update public.mission_assignments set status = 'open' where id = v_assignment.id;
  return jsonb_build_object('status', 'declined', 'already_reviewed', false, 'stars', 0);
end;
$$;

-- Internal: approve a pending redemption, spending stars. Caller must hold the
-- child row lock and have verified membership.
create function public.approve_redemption_internal(p_redemption uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_red public.reward_redemptions;
  v_title text;
begin
  select * into v_red from public.reward_redemptions where id = p_redemption;
  if public.child_balance_internal(v_red.child_id) < v_red.star_cost then
    raise exception 'insufficient_stars';
  end if;
  select title into v_title from public.rewards where id = v_red.reward_id;

  insert into public.star_ledger (
    workspace_id, child_id, entry_type, amount, redemption_id, reason, created_by
  ) values (
    v_red.workspace_id, v_red.child_id, 'spend', -v_red.star_cost, v_red.id, left(v_title, 200), auth.uid()
  );
  update public.reward_redemptions
     set status = 'approved', reviewed_by = auth.uid(), reviewed_at = now()
   where id = v_red.id;
end;
$$;

-- A child asks for a reward. Rewards that don't need approval are redeemed at once.
create function public.request_redemption(p_reward uuid, p_child uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_reward public.rewards;
  v_pending integer;
  v_redemption uuid;
begin
  select * into v_reward from public.rewards where id = p_reward;
  if not found or not public.is_workspace_member(v_reward.workspace_id) then
    raise exception 'not_found';
  end if;
  if not v_reward.is_active or v_reward.archived_at is not null then
    raise exception 'reward_unavailable';
  end if;

  -- Lock the child row: serializes all star spending for this child.
  perform 1 from public.child_profiles
   where id = p_child and workspace_id = v_reward.workspace_id and archived_at is null
   for update;
  if not found then
    raise exception 'not_found';
  end if;

  -- Stars already promised to pending requests are not available to spend again.
  select coalesce(sum(star_cost), 0) into v_pending
    from public.reward_redemptions where child_id = p_child and status = 'pending';
  if public.child_balance_internal(p_child) - v_pending < v_reward.star_cost then
    raise exception 'insufficient_stars';
  end if;

  insert into public.reward_redemptions (workspace_id, reward_id, child_id, star_cost, requested_by)
  values (v_reward.workspace_id, v_reward.id, p_child, v_reward.star_cost, auth.uid())
  returning id into v_redemption;

  if not v_reward.requires_approval then
    perform public.approve_redemption_internal(v_redemption);
    return jsonb_build_object('id', v_redemption, 'status', 'approved');
  end if;
  return jsonb_build_object('id', v_redemption, 'status', 'pending');
end;
$$;

-- Approve or decline a redemption request. Idempotent and overspend-safe.
create function public.review_redemption(p_redemption uuid, p_approve boolean, p_note text default null)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_red public.reward_redemptions;
begin
  select * into v_red from public.reward_redemptions where id = p_redemption;
  if not found or not public.is_workspace_member(v_red.workspace_id) then
    raise exception 'not_found';
  end if;

  -- Same lock order as request_redemption: child first, then redemption.
  perform 1 from public.child_profiles where id = v_red.child_id for update;
  select * into v_red from public.reward_redemptions where id = p_redemption for update;

  if v_red.status <> 'pending' then
    return jsonb_build_object('status', v_red.status, 'already_reviewed', true);
  end if;

  if p_note is not null then
    update public.reward_redemptions set note = nullif(btrim(p_note), '') where id = v_red.id;
  end if;

  if p_approve then
    perform public.approve_redemption_internal(v_red.id);
    return jsonb_build_object('status', 'approved', 'already_reviewed', false);
  end if;

  update public.reward_redemptions
     set status = 'declined', reviewed_by = auth.uid(), reviewed_at = now()
   where id = v_red.id;
  return jsonb_build_object('status', 'declined', 'already_reviewed', false);
end;
$$;

-- A child withdraws their own pending request.
create function public.cancel_redemption(p_redemption uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_red public.reward_redemptions;
begin
  select * into v_red from public.reward_redemptions where id = p_redemption for update;
  if not found or not public.is_workspace_member(v_red.workspace_id) then
    raise exception 'not_found';
  end if;
  if v_red.status <> 'pending' then
    raise exception 'redemption_not_pending';
  end if;
  update public.reward_redemptions set status = 'cancelled', reviewed_at = now()
   where id = v_red.id;
end;
$$;

-- Manual correction by an adult. Cannot take a balance below zero.
create function public.adjust_stars(p_child uuid, p_amount integer, p_reason text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_workspace uuid;
begin
  select workspace_id into v_workspace from public.child_profiles where id = p_child for update;
  if v_workspace is null or not public.is_workspace_member(v_workspace) then
    raise exception 'not_found';
  end if;
  if p_amount is null or p_amount = 0 or abs(p_amount) > 1000 then
    raise exception 'invalid_star_value';
  end if;
  if p_reason is null or btrim(p_reason) = '' then
    raise exception 'reason_required';
  end if;
  if public.child_balance_internal(p_child) + p_amount < 0 then
    raise exception 'insufficient_stars';
  end if;

  insert into public.star_ledger (workspace_id, child_id, entry_type, amount, reason, created_by)
  values (v_workspace, p_child, 'adjustment', p_amount, left(btrim(p_reason), 200), auth.uid());
end;
$$;

-- Dashboard metrics for an inclusive date range [p_from, p_to] evaluated in the
-- workspace timezone: timestamps are counted when
--   p_from 00:00 local <= ts < (p_to + 1 day) 00:00 local.
-- See docs/metrics.md for definitions.
create function public.dashboard_metrics(
  p_workspace uuid,
  p_from date,
  p_to date,
  p_child uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_tz text;
  v_today date;
  v_start timestamptz;
  v_end timestamptz;
  v_due_to date;
  v_result jsonb;
begin
  if not public.is_workspace_member(p_workspace) then
    raise exception 'not_found';
  end if;
  if p_to < p_from or p_to - p_from > 366 then
    raise exception 'invalid_date_range';
  end if;
  if p_child is not null and not exists (
    select 1 from public.child_profiles where id = p_child and workspace_id = p_workspace
  ) then
    raise exception 'not_found';
  end if;

  select timezone into v_tz from public.workspaces where id = p_workspace;
  v_today := (now() at time zone v_tz)::date;
  v_start := p_from::timestamp at time zone v_tz;
  v_end := (p_to + 1)::timestamp at time zone v_tz;
  v_due_to := least(p_to, v_today);

  perform public.ensure_assignments(p_workspace, p_from, v_due_to);

  with kids as (
    select c.id, c.display_name, c.avatar, c.color
    from public.child_profiles c
    where c.workspace_id = p_workspace
      and (p_child is null or c.id = p_child)
      and (c.archived_at is null or c.id = p_child)
  ),
  due as (
    select a.child_id,
           count(*) filter (where a.status <> 'cancelled') as due_count,
           count(*) filter (where a.status = 'approved') as completed_due
    from public.mission_assignments a
    where a.workspace_id = p_workspace
      and a.due_on between p_from and v_due_to
      and a.child_id in (select id from kids)
    group by a.child_id
  ),
  approvals as (
    select s.child_id, count(*) as approved
    from public.mission_submissions s
    where s.workspace_id = p_workspace and s.status = 'approved'
      and s.reviewed_at >= v_start and s.reviewed_at < v_end
      and s.child_id in (select id from kids)
    group by s.child_id
  ),
  ledger as (
    select l.child_id,
           coalesce(sum(l.amount) filter (where l.entry_type = 'earn'), 0) as earned,
           coalesce(-sum(l.amount) filter (where l.entry_type = 'spend'), 0) as spent,
           coalesce(sum(l.amount) filter (where l.entry_type in ('adjustment', 'reversal')), 0) as adjusted
    from public.star_ledger l
    where l.workspace_id = p_workspace
      and l.created_at >= v_start and l.created_at < v_end
      and l.child_id in (select id from kids)
    group by l.child_id
  ),
  redeemed as (
    select r.child_id, count(*) as redeemed
    from public.reward_redemptions r
    where r.workspace_id = p_workspace and r.status = 'approved'
      and r.reviewed_at >= v_start and r.reviewed_at < v_end
      and r.child_id in (select id from kids)
    group by r.child_id
  ),
  per_child as (
    select k.id, k.display_name, k.avatar, k.color,
           coalesce(a.approved, 0) as missions_completed,
           coalesce(d.due_count, 0) as due_assignments,
           coalesce(d.completed_due, 0) as completed_due,
           coalesce(l.earned, 0) as stars_earned,
           coalesce(l.spent, 0) as stars_spent,
           coalesce(l.adjusted, 0) as stars_adjusted,
           coalesce(r.redeemed, 0) as rewards_redeemed,
           public.child_balance_internal(k.id) as balance
    from kids k
    left join due d on d.child_id = k.id
    left join approvals a on a.child_id = k.id
    left join ledger l on l.child_id = k.id
    left join redeemed r on r.child_id = k.id
  )
  select jsonb_build_object(
    'from', p_from,
    'to', p_to,
    'timezone', v_tz,
    'today', v_today,
    'missions_completed', coalesce(sum(missions_completed), 0),
    'due_assignments', coalesce(sum(due_assignments), 0),
    'completed_due', coalesce(sum(completed_due), 0),
    'stars_earned', coalesce(sum(stars_earned), 0),
    'stars_spent', coalesce(sum(stars_spent), 0),
    'stars_adjusted', coalesce(sum(stars_adjusted), 0),
    'rewards_redeemed', coalesce(sum(rewards_redeemed), 0),
    'pending_reviews', (
      select count(*) from public.mission_submissions s
      where s.workspace_id = p_workspace and s.status = 'pending'
        and (p_child is null or s.child_id = p_child)
    ),
    'pending_redemptions', (
      select count(*) from public.reward_redemptions r
      where r.workspace_id = p_workspace and r.status = 'pending'
        and (p_child is null or r.child_id = p_child)
    ),
    'children', coalesce(
      jsonb_agg(
        jsonb_build_object(
          'id', id, 'display_name', display_name, 'avatar', avatar, 'color', color,
          'missions_completed', missions_completed, 'due_assignments', due_assignments,
          'completed_due', completed_due, 'stars_earned', stars_earned,
          'stars_spent', stars_spent, 'stars_adjusted', stars_adjusted,
          'rewards_redeemed', rewards_redeemed, 'balance', balance
        ) order by display_name
      ),
      '[]'::jsonb
    )
  )
  into v_result
  from per_child;

  return v_result;
end;
$$;

-- ---------------------------------------------------------------------------
-- Grants. Supabase grants broad default privileges on new public objects; replace
-- them with an explicit allow-list.
-- ---------------------------------------------------------------------------

revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke execute on all functions in schema public from public, anon, authenticated;

grant usage on schema public to authenticated;

grant select on
  public.profiles,
  public.workspaces,
  public.workspace_members,
  public.child_profiles,
  public.missions,
  public.mission_children,
  public.mission_assignments,
  public.mission_submissions,
  public.rewards,
  public.reward_redemptions,
  public.star_ledger,
  public.child_balances
to authenticated;

grant update (display_name) on public.profiles to authenticated;
grant update (name, timezone) on public.workspaces to authenticated;
grant insert (workspace_id, display_name, avatar, color) on public.child_profiles to authenticated;
grant update (display_name, avatar, color, archived_at) on public.child_profiles to authenticated;
grant insert (workspace_id, title, description, star_cost, requires_approval) on public.rewards to authenticated;
grant update (title, description, star_cost, requires_approval, is_active, archived_at) on public.rewards to authenticated;

-- Helpers referenced from RLS policies must be executable by the querying role.
grant execute on function public.is_workspace_member(uuid) to authenticated;
grant execute on function public.is_workspace_owner(uuid) to authenticated;
grant execute on function public.shares_workspace_with(uuid) to authenticated;
grant execute on function public.workspace_today(uuid) to authenticated;

grant execute on function public.create_family(text, text, text, text) to authenticated;
grant execute on function public.set_parent_pin(uuid, text) to authenticated;
grant execute on function public.verify_parent_pin(uuid, text) to authenticated;
grant execute on function public.ensure_assignments(uuid, date, date) to authenticated;
grant execute on function public.save_mission(
  uuid, text, text, integer, public.mission_recurrence, smallint[], date, boolean, uuid[], uuid, date
) to authenticated;
grant execute on function public.archive_mission(uuid) to authenticated;
grant execute on function public.submit_assignment(uuid) to authenticated;
grant execute on function public.review_submission(uuid, boolean, integer, text) to authenticated;
grant execute on function public.request_redemption(uuid, uuid) to authenticated;
grant execute on function public.review_redemption(uuid, boolean, text) to authenticated;
grant execute on function public.cancel_redemption(uuid) to authenticated;
grant execute on function public.adjust_stars(uuid, integer, text) to authenticated;
grant execute on function public.dashboard_metrics(uuid, date, date, uuid) to authenticated;
