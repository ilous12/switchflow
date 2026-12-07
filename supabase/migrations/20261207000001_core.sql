-- Core schema for SPEC §6.1.
-- Writes go through the NestJS API (service role). Clients may only read their own rows,
-- so nobody can bypass server-time judgment by writing to PostgREST directly.

create type public.mission_kind as enum ('count', 'binary', 'slots', 'steps');
create type public.cadence as enum ('daily', 'weekly');
create type public.day_status as enum ('done', 'short', 'absent');
create type public.account_status as enum ('active', 'suspended');

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  status public.account_status not null default 'active',
  notify_time time not null default '22:00',
  created_at timestamptz not null default now()
);

create table public.missions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null check (char_length(title) between 1 and 50),
  kind public.mission_kind not null,
  source text not null default 'manual' check (source in ('manual', 'health')),
  unit text check (unit is null or char_length(unit) <= 10),
  created_on date not null,
  archived_on date,
  created_at timestamptz not null default now(),
  check ((kind = 'steps') = (source = 'health')),
  check (archived_on is null or archived_on >= created_on)
);
create index missions_user_idx on public.missions (user_id);

-- Settings snapshot. A change is stored with effective_from = next KST day (SPEC §2.3 rule 9).
create table public.mission_versions (
  mission_id uuid not null references public.missions (id) on delete cascade,
  effective_from date not null,
  cadence public.cadence not null,
  weekdays smallint[] not null default '{}',
  target integer not null check (target > 0),
  slots jsonb not null default '[]'::jsonb check (jsonb_typeof(slots) = 'array'),
  primary key (mission_id, effective_from),
  check (
    (cadence = 'daily' and cardinality(weekdays) = 0)
    or (cadence = 'weekly' and cardinality(weekdays) between 1 and 7 and weekdays <@ '{1,2,3,4,5,6,7}')
  )
);

-- Append-only. kst_date and server_time are set by the API from the server clock.
create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null unique,
  mission_id uuid not null references public.missions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kst_date date not null,
  slot_id text,
  value integer not null check (value >= 0),
  server_time timestamptz not null default now()
);
create index checkins_mission_day_idx on public.checkins (mission_id, kst_date);

-- Immutable once the closing job writes it.
create table public.day_results (
  mission_id uuid not null references public.missions (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  kst_date date not null,
  status public.day_status not null,
  total integer not null default 0,
  closed_at timestamptz not null default now(),
  primary key (mission_id, kst_date)
);

create table public.push_tokens (
  user_id uuid not null references auth.users (id) on delete cascade,
  expo_token text not null unique,
  platform text not null check (platform in ('ios', 'android')),
  updated_at timestamptz not null default now(),
  primary key (user_id, expo_token)
);

-- starts_on inclusive, ends_on (unsuspend day) exclusive, null = ongoing (SPEC §2.3 rule 12).
create table public.account_suspensions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  starts_on date not null,
  ends_on date check (ends_on is null or ends_on > starts_on),
  reason text not null check (char_length(reason) > 0),
  operator_id uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now()
);
create index account_suspensions_user_idx on public.account_suspensions (user_id);

create table public.user_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('suspended', 'unsuspended')),
  payload jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

-- Append-only guard. UPDATE is never allowed. DELETE is allowed only as part of deleting
-- the owning auth user (account deletion cascades after the parent row is gone).
create function public.forbid_record_mutation() returns trigger
language plpgsql as $$
begin
  if tg_op = 'DELETE' and not exists (select 1 from auth.users where id = old.user_id) then
    return old;
  end if;
  raise exception '% is append-only (% blocked)', tg_table_name, tg_op
    using errcode = 'P0001';
end;
$$;

create trigger checkins_append_only before update or delete on public.checkins
  for each row execute function public.forbid_record_mutation();
create trigger day_results_append_only before update or delete on public.day_results
  for each row execute function public.forbid_record_mutation();

-- RLS: read own rows only, no client writes.
alter table public.profiles enable row level security;
alter table public.missions enable row level security;
alter table public.mission_versions enable row level security;
alter table public.checkins enable row level security;
alter table public.day_results enable row level security;
alter table public.push_tokens enable row level security;
alter table public.account_suspensions enable row level security;
alter table public.user_notices enable row level security;

create policy "own profile" on public.profiles for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own missions" on public.missions for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own mission versions" on public.mission_versions for select to authenticated
  using (exists (select 1 from public.missions m where m.id = mission_id and m.user_id = (select auth.uid())));
create policy "own checkins" on public.checkins for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own day results" on public.day_results for select to authenticated
  using (user_id = (select auth.uid()));
create policy "own notices" on public.user_notices for select to authenticated
  using (user_id = (select auth.uid()));
-- push_tokens, account_suspensions: no client access.
