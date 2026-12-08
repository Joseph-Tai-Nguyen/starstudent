-- Mission Stars — Play & Learn foundation (Phase 1)
--
-- Tables:
--   * child_game_settings   : per-child weekday/weekend limits, bonus star cap, levels
--   * child_game_usage_daily: server-measured daily play time and PIN-granted extensions
--   * child_game_progress   : compact save/resume state (<= 64 KB) per child x game x item
--   * game_bonus_requests   : pending bonus star requests approved by adults in Reviews
--
-- Security model:
--   * RLS enabled on every new table; authenticated adults can SELECT rows in
--     workspaces they belong to. No direct INSERT/UPDATE/DELETE grants.
--   * All mutations go through SECURITY DEFINER RPCs that verify is_workspace_member()
--     and enforce active non-archived child ownership inside one transaction.
--   * Game bonuses are recorded in star_ledger with entry_type = 'game_bonus' and a
--     unique game_bonus_request_id, preserving exactly-once semantics and keeping
--     mission 'earn' totals separate.

-- ---------------------------------------------------------------------------
-- Tables
-- ---------------------------------------------------------------------------

create table public.child_game_settings (
  child_id uuid primary key,
  workspace_id uuid not null,
  -- null = no daily limit; otherwise minutes allowed on weekdays (Mon–Fri)
  daily_limit_minutes integer
    check (daily_limit_minutes is null or daily_limit_minutes between 5 and 240),
  -- null = no daily limit; otherwise minutes allowed on weekends (Sat–Sun)
  weekend_limit_minutes integer
    check (weekend_limit_minutes is null or weekend_limit_minutes between 5 and 240),
  bonus_star_value integer not null default 1 check (bonus_star_value between 1 and 5),
  daily_bonus_cap integer not null default 3 check (daily_bonus_cap between 0 and 10),
  preferred_language text not null default 'both'
    check (preferred_language in ('en', 'fr', 'both')),
  math_level smallint not null default 1 check (math_level between 1 and 5),
  reading_level smallint not null default 1 check (reading_level between 1 and 3),
  updated_at timestamptz not null default now(),
  foreign key (child_id, workspace_id) references public.child_profiles (id, workspace_id) on delete cascade
);
create index child_game_settings_workspace_idx on public.child_game_settings (workspace_id);

create table public.child_game_usage_daily (
  child_id uuid not null,
  workspace_id uuid not null,
  usage_date date not null,
  seconds_used integer not null default 0 check (seconds_used between 0 and 86400),
  bonus_minutes integer not null default 0 check (bonus_minutes between 0 and 240),
  last_heartbeat_at timestamptz,
  updated_at timestamptz not null default now(),
  primary key (child_id, usage_date),
  foreign key (child_id, workspace_id) references public.child_profiles (id, workspace_id) on delete cascade
);
create index child_game_usage_daily_workspace_date_idx
  on public.child_game_usage_daily (workspace_id, usage_date);

create table public.child_game_progress (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  child_id uuid not null,
  game_type text not null
    check (game_type in ('math', 'coloring', 'reading_en', 'reading_fr', 'writing_en', 'writing_fr')),
  item_key text not null check (item_key ~ '^[a-z0-9:_-]{1,80}$'),
  status text not null default 'in_progress' check (status in ('in_progress', 'completed')),
  progress_percent smallint not null default 0 check (progress_percent between 0 and 100),
  state_json jsonb not null default '{}'::jsonb check (octet_length(state_json::text) <= 65536),
  best_score integer not null default 0 check (best_score >= 0),
  completions_count integer not null default 0 check (completions_count >= 0),
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (child_id, game_type, item_key),
  unique (id, workspace_id),
  foreign key (child_id, workspace_id) references public.child_profiles (id, workspace_id) on delete cascade
);
create index child_game_progress_child_updated_idx
  on public.child_game_progress (child_id, updated_at desc);

create table public.game_bonus_requests (
  id uuid primary key default gen_random_uuid(),
  workspace_id uuid not null,
  child_id uuid not null,
  progress_id uuid not null,
  round_no integer not null check (round_no >= 1),
  game_type text not null
    check (game_type in ('math', 'coloring', 'reading_en', 'reading_fr', 'writing_en', 'writing_fr')),
  summary text not null check (char_length(btrim(summary)) between 1 and 120),
  requested_on date not null,
  star_value integer not null check (star_value between 1 and 5),
  status public.review_status not null default 'pending',
  requested_by uuid not null,
  requested_at timestamptz not null default now(),
  reviewed_by uuid,
  reviewed_at timestamptz,
  stars_awarded integer check (stars_awarded between 0 and 5),
  feedback text check (char_length(feedback) <= 300),
  unique (progress_id, round_no),
  unique (id, workspace_id),
  foreign key (child_id, workspace_id) references public.child_profiles (id, workspace_id) on delete cascade,
  foreign key (progress_id, workspace_id) references public.child_game_progress (id, workspace_id) on delete cascade
);
create index game_bonus_requests_workspace_status_idx
  on public.game_bonus_requests (workspace_id, status, reviewed_at);
create index game_bonus_requests_child_date_idx
  on public.game_bonus_requests (child_id, requested_on);

-- Link append-only star_ledger to approved game bonus requests.
alter table public.star_ledger
  add column game_bonus_request_id uuid unique references public.game_bonus_requests (id),
  add constraint star_ledger_game_bonus_check check (
    (entry_type = 'game_bonus') = (game_bonus_request_id is not null)
    and (entry_type <> 'game_bonus' or amount > 0)
  );

-- ---------------------------------------------------------------------------
-- Triggers
-- ---------------------------------------------------------------------------

create trigger child_game_settings_updated_at before update on public.child_game_settings
  for each row execute function public.set_updated_at();
create trigger child_game_usage_daily_updated_at before update on public.child_game_usage_daily
  for each row execute function public.set_updated_at();
create trigger child_game_progress_updated_at before update on public.child_game_progress
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------------

alter table public.child_game_settings enable row level security;
alter table public.child_game_usage_daily enable row level security;
alter table public.child_game_progress enable row level security;
alter table public.game_bonus_requests enable row level security;

create policy child_game_settings_select on public.child_game_settings for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy child_game_usage_daily_select on public.child_game_usage_daily for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy child_game_progress_select on public.child_game_progress for select to authenticated
  using (public.is_workspace_member(workspace_id));
create policy game_bonus_requests_select on public.game_bonus_requests for select to authenticated
  using (public.is_workspace_member(workspace_id));

-- ---------------------------------------------------------------------------
-- Internal helpers (not granted to authenticated)
-- ---------------------------------------------------------------------------

-- Returns the child's effective daily play limit in minutes for a local calendar
-- date, or NULL if unlimited. Missing settings rows lazily default to 30 min.
create function public.child_effective_limit_minutes_internal(p_child uuid, p_day date)
returns integer
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_settings public.child_game_settings;
  v_is_weekend boolean := extract(dow from p_day) in (0, 6);
begin
  select * into v_settings from public.child_game_settings where child_id = p_child;
  if not found then
    return 30;
  end if;
  if v_is_weekend then
    return v_settings.weekend_limit_minutes;
  end if;
  return v_settings.daily_limit_minutes;
end;
$$;

-- Build the time-status JSON object from already-verified child + workspace + usage.
create function public.format_game_time_status_internal(
  p_day date,
  p_limit_minutes integer,
  p_seconds_used integer,
  p_bonus_minutes integer
)
returns jsonb
language plpgsql
immutable
set search_path = ''
as $$
declare
  v_limit_seconds integer;
  v_remaining integer;
  v_locked boolean;
begin
  if p_limit_minutes is null then
    v_limit_seconds := null;
    v_remaining := null;
    v_locked := false;
  else
    v_limit_seconds := (p_limit_minutes + p_bonus_minutes) * 60;
    v_remaining := greatest(0, v_limit_seconds - p_seconds_used);
    v_locked := (v_remaining = 0);
  end if;

  return jsonb_build_object(
    'usage_date', p_day,
    'is_weekend', extract(dow from p_day) in (0, 6),
    'seconds_used', p_seconds_used,
    'base_limit_minutes', p_limit_minutes,
    'bonus_minutes', p_bonus_minutes,
    'limit_seconds', v_limit_seconds,
    'remaining_seconds', v_remaining,
    'locked', v_locked
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Domain RPCs
-- ---------------------------------------------------------------------------

create function public.save_child_game_settings(
  p_child uuid,
  p_bonus_star_value integer,
  p_daily_bonus_cap integer,
  p_preferred_language text,
  p_math_level smallint,
  p_reading_level smallint,
  p_daily_limit_minutes integer default null,
  p_weekend_limit_minutes integer default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ws uuid;
begin
  select workspace_id into v_ws
    from public.child_profiles
   where id = p_child and archived_at is null;
  if v_ws is null or not public.is_workspace_member(v_ws) then
    raise exception 'not_found';
  end if;

  if (p_daily_limit_minutes is not null and (p_daily_limit_minutes < 5 or p_daily_limit_minutes > 240))
     or (p_weekend_limit_minutes is not null and (p_weekend_limit_minutes < 5 or p_weekend_limit_minutes > 240))
     or p_bonus_star_value is null or p_bonus_star_value < 1 or p_bonus_star_value > 5
     or p_daily_bonus_cap is null or p_daily_bonus_cap < 0 or p_daily_bonus_cap > 10
     or p_preferred_language is null or p_preferred_language not in ('en', 'fr', 'both')
     or p_math_level is null or p_math_level < 1 or p_math_level > 5
     or p_reading_level is null or p_reading_level < 1 or p_reading_level > 3
  then
    raise exception 'invalid_game_settings';
  end if;

  insert into public.child_game_settings (
    child_id, workspace_id, daily_limit_minutes, weekend_limit_minutes,
    bonus_star_value, daily_bonus_cap, preferred_language, math_level, reading_level
  ) values (
    p_child, v_ws, p_daily_limit_minutes, p_weekend_limit_minutes,
    p_bonus_star_value, p_daily_bonus_cap, p_preferred_language, p_math_level, p_reading_level
  )
  on conflict (child_id) do update set
    daily_limit_minutes = excluded.daily_limit_minutes,
    weekend_limit_minutes = excluded.weekend_limit_minutes,
    bonus_star_value = excluded.bonus_star_value,
    daily_bonus_cap = excluded.daily_bonus_cap,
    preferred_language = excluded.preferred_language,
    math_level = excluded.math_level,
    reading_level = excluded.reading_level;
end;
$$;

create function public.game_time_status(p_child uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_ws uuid;
  v_today date;
  v_limit_min integer;
  v_used integer := 0;
  v_bonus integer := 0;
begin
  select workspace_id into v_ws
    from public.child_profiles
   where id = p_child and archived_at is null;
  if v_ws is null or not public.is_workspace_member(v_ws) then
    raise exception 'not_found';
  end if;

  v_today := public.workspace_today(v_ws);
  v_limit_min := public.child_effective_limit_minutes_internal(p_child, v_today);

  select seconds_used, bonus_minutes
    into v_used, v_bonus
    from public.child_game_usage_daily
   where child_id = p_child and usage_date = v_today;

  return public.format_game_time_status_internal(
    v_today, v_limit_min, coalesce(v_used, 0), coalesce(v_bonus, 0)
  );
end;
$$;

-- Server-measured heartbeat. First call starts the clock (credits 0). Subsequent
-- calls within 90 s credit min(45, elapsed) seconds, never overshooting today's cap.
create function public.game_heartbeat(p_child uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ws uuid;
  v_today date;
  v_limit_min integer;
  v_base_limit_sec integer;
  v_row public.child_game_usage_daily;
begin
  select workspace_id into v_ws
    from public.child_profiles
   where id = p_child and archived_at is null;
  if v_ws is null or not public.is_workspace_member(v_ws) then
    raise exception 'not_found';
  end if;

  v_today := public.workspace_today(v_ws);
  v_limit_min := public.child_effective_limit_minutes_internal(p_child, v_today);
  v_base_limit_sec := case when v_limit_min is null then null else v_limit_min * 60 end;

  insert into public.child_game_usage_daily as u (
    child_id, workspace_id, usage_date, seconds_used, bonus_minutes, last_heartbeat_at
  ) values (
    p_child, v_ws, v_today, 0, 0, now()
  )
  on conflict (child_id, usage_date) do update set
    seconds_used = case
      when v_base_limit_sec is null then
        least(
          86400,
          u.seconds_used + case
            when u.last_heartbeat_at is not null and u.last_heartbeat_at > now() - interval '90 seconds'
              then least(45, greatest(0, floor(extract(epoch from now() - u.last_heartbeat_at))::int))
            else 0
          end
        )
      else
        greatest(
          u.seconds_used,
          least(
            v_base_limit_sec + u.bonus_minutes * 60,
            u.seconds_used + case
              when u.last_heartbeat_at is not null and u.last_heartbeat_at > now() - interval '90 seconds'
                then least(45, greatest(0, floor(extract(epoch from now() - u.last_heartbeat_at))::int))
              else 0
            end
          )
        )
    end,
    last_heartbeat_at = now(),
    updated_at = now()
  returning * into v_row;

  return public.format_game_time_status_internal(
    v_today, v_limit_min, v_row.seconds_used, v_row.bonus_minutes
  );
end;
$$;

-- Parent enters PIN on the Time's up screen to add minutes for today.
-- Returns on a bad PIN instead of raising so failed PIN attempts & lockout persist.
create function public.grant_game_time(
  p_child uuid,
  p_parent_pin text,
  p_minutes integer
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ws uuid;
  v_today date;
  v_pin jsonb;
begin
  select workspace_id into v_ws
    from public.child_profiles
   where id = p_child and archived_at is null;
  if v_ws is null or not public.is_workspace_member(v_ws) then
    raise exception 'not_found';
  end if;

  if p_minutes is null or p_minutes < 5 or p_minutes > 120 then
    raise exception 'invalid_time_extension';
  end if;

  v_pin := public.verify_parent_pin(v_ws, p_parent_pin);
  if not coalesce((v_pin ->> 'ok')::boolean, false) then
    return jsonb_build_object(
      'granted', false,
      'locked_until', v_pin -> 'locked_until',
      'no_pin', coalesce((v_pin ->> 'no_pin')::boolean, false)
    );
  end if;

  v_today := public.workspace_today(v_ws);

  insert into public.child_game_usage_daily as u (
    child_id, workspace_id, usage_date, seconds_used, bonus_minutes, last_heartbeat_at
  ) values (
    p_child, v_ws, v_today, 0, p_minutes, null
  )
  on conflict (child_id, usage_date) do update set
    bonus_minutes = least(240, u.bonus_minutes + p_minutes),
    last_heartbeat_at = null,
    updated_at = now();

  return jsonb_build_object(
    'granted', true,
    'status', public.game_time_status(p_child)
  );
end;
$$;

create function public.reset_game_time_today(p_child uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ws uuid;
  v_today date;
begin
  select workspace_id into v_ws
    from public.child_profiles
   where id = p_child and archived_at is null;
  if v_ws is null or not public.is_workspace_member(v_ws) then
    raise exception 'not_found';
  end if;

  v_today := public.workspace_today(v_ws);

  update public.child_game_usage_daily
     set seconds_used = 0,
         last_heartbeat_at = null,
         updated_at = now()
   where child_id = p_child and usage_date = v_today;
end;
$$;

create function public.save_game_progress(
  p_child uuid,
  p_game_type text,
  p_item_key text,
  p_state jsonb,
  p_percent smallint
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ws uuid;
  v_state jsonb := coalesce(p_state, '{}'::jsonb);
  v_id uuid;
begin
  select workspace_id into v_ws
    from public.child_profiles
   where id = p_child and archived_at is null;
  if v_ws is null or not public.is_workspace_member(v_ws) then
    raise exception 'not_found';
  end if;

  if p_game_type is null or p_game_type not in ('math', 'coloring', 'reading_en', 'reading_fr', 'writing_en', 'writing_fr') then
    raise exception 'invalid_game_settings';
  end if;
  if p_item_key is null or p_item_key !~ '^[a-z0-9:_-]{1,80}$' then
    raise exception 'invalid_game_settings';
  end if;
  if p_percent is null or p_percent < 0 or p_percent > 100 then
    raise exception 'invalid_game_settings';
  end if;
  if octet_length(v_state::text) > 65536 then
    raise exception 'state_too_large';
  end if;

  insert into public.child_game_progress (
    workspace_id, child_id, game_type, item_key, status, progress_percent, state_json
  ) values (
    v_ws, p_child, p_game_type, p_item_key, 'in_progress', p_percent, v_state
  )
  on conflict (child_id, game_type, item_key) do update set
    status = 'in_progress',
    progress_percent = excluded.progress_percent,
    state_json = excluded.state_json,
    updated_at = now()
  returning id into v_id;

  return v_id;
end;
$$;

-- Complete an in-progress round and, if under today's cap, queue a pending bonus
-- request for an adult to approve in Reviews.
create function public.complete_game_round(
  p_child uuid,
  p_game_type text,
  p_item_key text,
  p_state jsonb,
  p_score integer,
  p_summary text
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_ws uuid;
  v_today date;
  v_state jsonb := coalesce(p_state, '{}'::jsonb);
  v_summary text := left(btrim(coalesce(p_summary, '')), 120);
  v_prog public.child_game_progress;
  v_round_no integer;
  v_cap integer := 3;
  v_star_value integer := 1;
  v_today_count integer := 0;
  v_bonus_requested boolean := false;
  v_cap_reached boolean := false;
begin
  -- Lock child row first to serialize daily bonus cap checks.
  select workspace_id into v_ws
    from public.child_profiles
   where id = p_child and archived_at is null
   for update;
  if v_ws is null or not public.is_workspace_member(v_ws) then
    raise exception 'not_found';
  end if;

  if p_score is null or p_score < 0 then
    raise exception 'invalid_game_settings';
  end if;
  if char_length(v_summary) = 0 then
    raise exception 'invalid_game_settings';
  end if;
  if octet_length(v_state::text) > 65536 then
    raise exception 'state_too_large';
  end if;

  select * into v_prog
    from public.child_game_progress
   where child_id = p_child and game_type = p_game_type and item_key = p_item_key
   for update;
  if not found or v_prog.status <> 'in_progress' then
    raise exception 'game_round_not_in_progress';
  end if;

  update public.child_game_progress
     set status = 'completed',
         progress_percent = 100,
         state_json = v_state,
         best_score = greatest(best_score, p_score),
         completions_count = completions_count + 1,
         completed_at = now(),
         updated_at = now()
   where id = v_prog.id
   returning completions_count into v_round_no;

  select coalesce(s.daily_bonus_cap, 3), coalesce(s.bonus_star_value, 1)
    into v_cap, v_star_value
    from public.child_game_settings s
   where s.child_id = p_child;
  if not found then
    v_cap := 3;
    v_star_value := 1;
  end if;

  v_today := public.workspace_today(v_ws);

  select count(*)::int into v_today_count
    from public.game_bonus_requests
   where child_id = p_child and requested_on = v_today;

  if v_cap > 0 and v_today_count < v_cap then
    insert into public.game_bonus_requests (
      workspace_id, child_id, progress_id, round_no, game_type,
      summary, requested_on, star_value, requested_by
    ) values (
      v_ws, p_child, v_prog.id, v_round_no, p_game_type,
      v_summary, v_today, v_star_value, auth.uid()
    );
    v_bonus_requested := true;
    v_today_count := v_today_count + 1;
  elsif v_cap > 0 then
    v_cap_reached := true;
  end if;

  return jsonb_build_object(
    'round_no', v_round_no,
    'bonus_requested', v_bonus_requested,
    'cap_reached', v_cap_reached,
    'today_requests', v_today_count,
    'daily_cap', v_cap,
    'star_value', v_star_value
  );
end;
$$;

-- Adult approves or declines a pending game bonus request. Idempotent; awards at
-- most once via unique star_ledger.game_bonus_request_id.
create function public.review_game_bonus(
  p_request uuid,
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
  v_req public.game_bonus_requests;
  v_stars integer;
begin
  select * into v_req from public.game_bonus_requests where id = p_request;
  if not found or not public.is_workspace_member(v_req.workspace_id) then
    raise exception 'bonus_not_found';
  end if;

  -- Lock order: child -> request (consistent with review_redemption).
  perform 1 from public.child_profiles where id = v_req.child_id for update;
  select * into v_req from public.game_bonus_requests where id = p_request for update;

  if v_req.status <> 'pending' then
    return jsonb_build_object(
      'status', v_req.status,
      'already_reviewed', true,
      'stars', coalesce(v_req.stars_awarded, 0)
    );
  end if;

  if p_approve then
    v_stars := coalesce(p_stars, v_req.star_value);
    if v_stars < 0 or v_stars > 5 then
      raise exception 'invalid_star_value';
    end if;

    update public.game_bonus_requests
       set status = 'approved',
           reviewed_by = auth.uid(),
           reviewed_at = now(),
           feedback = nullif(btrim(coalesce(p_feedback, '')), ''),
           stars_awarded = v_stars
     where id = v_req.id;

    if v_stars > 0 then
      insert into public.star_ledger (
        workspace_id, child_id, entry_type, amount, game_bonus_request_id, reason, created_by
      ) values (
        v_req.workspace_id, v_req.child_id, 'game_bonus', v_stars, v_req.id, left(v_req.summary, 200), auth.uid()
      );
    end if;

    return jsonb_build_object('status', 'approved', 'already_reviewed', false, 'stars', v_stars);
  end if;

  update public.game_bonus_requests
     set status = 'declined',
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         feedback = nullif(btrim(coalesce(p_feedback, '')), ''),
         stars_awarded = 0
   where id = v_req.id;

  return jsonb_build_object('status', 'declined', 'already_reviewed', false, 'stars', 0);
end;
$$;

-- ---------------------------------------------------------------------------
-- Update dashboard_metrics() to expose game_bonus_stars & pending_game_bonuses
-- while keeping stars_earned strictly for approved missions.
-- ---------------------------------------------------------------------------

create or replace function public.dashboard_metrics(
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
           coalesce(sum(l.amount) filter (where l.entry_type = 'game_bonus'), 0) as game_bonus,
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
           coalesce(l.game_bonus, 0) as game_bonus_stars,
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
    'game_bonus_stars', coalesce(sum(game_bonus_stars), 0),
    'stars_spent', coalesce(sum(stars_spent), 0),
    'stars_adjusted', coalesce(sum(stars_adjusted), 0),
    'rewards_redeemed', coalesce(sum(rewards_redeemed), 0),
    'pending_reviews', (
      select count(*) from public.mission_submissions s
      where s.workspace_id = p_workspace and s.status = 'pending'
        and (p_child is null or s.child_id = p_child)
    ),
    'pending_game_bonuses', (
      select count(*) from public.game_bonus_requests g
      where g.workspace_id = p_workspace and g.status = 'pending'
        and (p_child is null or g.child_id = p_child)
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
          'game_bonus_stars', game_bonus_stars,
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
-- Grants (explicit allow-list)
-- ---------------------------------------------------------------------------

revoke all on
  public.child_game_settings,
  public.child_game_usage_daily,
  public.child_game_progress,
  public.game_bonus_requests
from public, anon, authenticated;

revoke execute on function
  public.child_effective_limit_minutes_internal(uuid, date),
  public.format_game_time_status_internal(date, integer, integer, integer),
  public.save_child_game_settings(uuid, integer, integer, text, smallint, smallint, integer, integer),
  public.game_time_status(uuid),
  public.game_heartbeat(uuid),
  public.grant_game_time(uuid, text, integer),
  public.reset_game_time_today(uuid),
  public.save_game_progress(uuid, text, text, jsonb, smallint),
  public.complete_game_round(uuid, text, text, jsonb, integer, text),
  public.review_game_bonus(uuid, boolean, integer, text)
from public, anon, authenticated;

grant select on
  public.child_game_settings,
  public.child_game_usage_daily,
  public.child_game_progress,
  public.game_bonus_requests
to authenticated;

grant execute on function
  public.save_child_game_settings(uuid, integer, integer, text, smallint, smallint, integer, integer),
  public.game_time_status(uuid),
  public.game_heartbeat(uuid),
  public.grant_game_time(uuid, text, integer),
  public.reset_game_time_today(uuid),
  public.save_game_progress(uuid, text, text, jsonb, smallint),
  public.complete_game_round(uuid, text, text, jsonb, integer, text),
  public.review_game_bonus(uuid, boolean, integer, text)
to authenticated;
