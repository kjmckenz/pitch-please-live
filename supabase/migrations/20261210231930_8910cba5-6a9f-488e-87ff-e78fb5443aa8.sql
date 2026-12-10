create type public.app_role as enum ('host', 'moderator');

create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  created_at timestamptz not null default now(),
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "Users can read their own roles" on public.user_roles
  for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
revoke execute on function public.has_role(uuid, public.app_role) from public, anon;
grant execute on function public.has_role(uuid, public.app_role) to authenticated, service_role;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

create table public.staff_invites (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  role public.app_role not null,
  created_at timestamptz not null default now()
);
create unique index staff_invites_email_role_idx on public.staff_invites (lower(email), role);
grant all on public.staff_invites to service_role;
alter table public.staff_invites enable row level security;

create table public.events (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  description text not null default '',
  starts_at timestamptz not null,
  ends_at timestamptz,
  location text not null default '',
  luma_url text,
  max_pitches integer not null default 8,
  registration_open boolean not null default false,
  created_by uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant all on public.events to service_role;
alter table public.events enable row level security;
create trigger events_set_updated_at before update on public.events
  for each row execute function public.set_updated_at();

create table public.registrations (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  role text not null,
  name text,
  email text,
  device_key text,
  access_token uuid not null default gen_random_uuid() unique,
  created_at timestamptz not null default now(),
  constraint registrations_role_check check (role in ('pitcher', 'audience')),
  constraint registrations_pitcher_named check (role <> 'pitcher' or (name is not null and email is not null))
);
create index registrations_event_id_idx on public.registrations (event_id);
create unique index registrations_one_pitcher_per_event_idx
  on public.registrations (event_id, lower(email)) where role = 'pitcher';
create unique index registrations_one_audience_device_idx
  on public.registrations (event_id, device_key) where role = 'audience';
grant all on public.registrations to service_role;
alter table public.registrations enable row level security;

create table public.pitches (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  registration_id uuid not null unique references public.registrations(id) on delete cascade,
  title text not null,
  summary text not null,
  problem text not null default '',
  solution text not null default '',
  stage text not null default 'idea',
  feedback_wanted text not null default '',
  link text,
  status text not null default 'submitted',
  running_order integer,
  live_started_at timestamptz,
  ended_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint pitches_status_check check (status in ('submitted', 'approved', 'rejected', 'live', 'ended')),
  constraint pitches_stage_check check (stage in ('idea', 'prototype', 'launched', 'revenue'))
);
create index pitches_event_id_idx on public.pitches (event_id);
create unique index pitches_one_live_per_event_idx on public.pitches (event_id) where status = 'live';
grant all on public.pitches to service_role;
alter table public.pitches enable row level security;
create trigger pitches_set_updated_at before update on public.pitches
  for each row execute function public.set_updated_at();

create or replace function public.enforce_max_pitches()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  _max integer;
  _count integer;
begin
  select max_pitches into _max from public.events where id = new.event_id for update;
  select count(*) into _count from public.pitches
    where event_id = new.event_id and status <> 'rejected';
  if _count >= _max then
    raise exception 'event_full';
  end if;
  return new;
end;
$$;
revoke execute on function public.enforce_max_pitches() from public, anon, authenticated;
create trigger pitches_enforce_max before insert on public.pitches
  for each row execute function public.enforce_max_pitches();

create table public.feedback (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  pitch_id uuid not null references public.pitches(id) on delete cascade,
  audience_key text not null,
  answers jsonb not null,
  status text not null default 'visible',
  was_flagged boolean not null default false,
  moderated_by uuid,
  moderated_at timestamptz,
  created_at timestamptz not null default now(),
  constraint feedback_status_check check (status in ('visible', 'pending', 'hidden'))
);
create index feedback_pitch_id_idx on public.feedback (pitch_id, created_at);
create index feedback_event_status_idx on public.feedback (event_id, status);
grant all on public.feedback to service_role;
alter table public.feedback enable row level security;

create table public.feedback_strikes (
  pitch_id uuid not null references public.pitches(id) on delete cascade,
  audience_key text not null,
  prompts integer not null default 0,
  updated_at timestamptz not null default now(),
  primary key (pitch_id, audience_key)
);
grant all on public.feedback_strikes to service_role;
alter table public.feedback_strikes enable row level security;

create or replace function public.bump_feedback_strike(_pitch_id uuid, _audience_key text)
returns integer
language sql
set search_path = public
as $$
  insert into public.feedback_strikes (pitch_id, audience_key, prompts)
  values (_pitch_id, _audience_key, 1)
  on conflict (pitch_id, audience_key)
  do update set prompts = public.feedback_strikes.prompts + 1, updated_at = now()
  returning prompts
$$;
revoke execute on function public.bump_feedback_strike(uuid, text) from public, anon, authenticated;
grant execute on function public.bump_feedback_strike(uuid, text) to service_role;

insert into public.events (slug, title, description, starts_at, ends_at, location, luma_url, max_pitches, registration_open)
values (
  'founders-canvas',
  'The Founder’s Canvas: A Creative Strategy Workshop for Technical Founders Stuck on a Startup Problem',
  'A live startup strategy experiment. Using real challenges from the startup world, we map the problems and push them through structured creative frameworks to uncover solution paths most founders would never consider.',
  '2027-06-03 15:30:00+00',
  '2027-06-03 18:30:00+00',
  'Toronto Public Library, Lillian H. Smith Branch (Auditorium), 239 College St, Toronto, ON',
  'https://luma.com/o2u0cnf5',
  8,
  false
);