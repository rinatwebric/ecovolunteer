-- Supabase schema for EcoVolunteer
-- Run in Supabase SQL editor

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  name text not null,
  city text,
  avatar_url text,
  points_total integer not null default 0,
  points_week integer not null default 0,
  points_month integer not null default 0,
  week_key text not null default '',
  month_key text not null default '',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  category text not null,
  start_at timestamptz not null,
  end_at timestamptz not null,
  lat double precision not null,
  lng double precision not null,
  address text,
  image_url text,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now()
);

create index if not exists events_start_at_idx on public.events(start_at);
create index if not exists events_lat_lng_idx on public.events(lat, lng);

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  title text not null,
  description text not null,
  points integer not null
);
create index if not exists tasks_event_id_idx on public.tasks(event_id);

create table if not exists public.event_participants (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  status text not null default 'joined',
  created_at timestamptz not null default now(),
  unique(event_id, user_id)
);
create index if not exists ep_event_user_idx on public.event_participants(event_id, user_id);

create table if not exists public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_id uuid not null references public.events(id) on delete cascade,
  task_id uuid not null references public.tasks(id) on delete cascade,
  comment text not null default '',
  photo_urls text[] not null default '{}'::text[],
  geo_lat double precision,
  geo_lng double precision,
  moderation_status text not null default 'pending',
  moderation_reason text,
  points_awarded integer,
  moderated_by uuid references public.profiles(id),
  moderated_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists reports_user_idx on public.reports(user_id, created_at);
create index if not exists reports_event_idx on public.reports(event_id);
create index if not exists reports_moderation_idx on public.reports(moderation_status);

-- RLS
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.tasks enable row level security;
alter table public.event_participants enable row level security;
alter table public.reports enable row level security;

-- profiles policies
create policy "profiles_select_all" on public.profiles
  for select using (true);

create policy "profiles_insert_self" on public.profiles
  for insert with check (auth.uid() = id);

create policy "profiles_update_self" on public.profiles
  for update using (auth.uid() = id);

create policy "profiles_admin_update" on public.profiles
  for update using (
    exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true
    )
  );

-- events policies
create policy "events_select_all" on public.events
  for select using (true);

create policy "events_admin_all" on public.events
  for all using (
    exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true
    )
  );

-- tasks policies
create policy "tasks_select_all" on public.tasks
  for select using (true);

create policy "tasks_admin_all" on public.tasks
  for all using (
    exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true
    )
  );

-- event participants policies
create policy "participants_select_all" on public.event_participants
  for select using (true);

create policy "participants_insert_self" on public.event_participants
  for insert with check (auth.uid() = user_id);

create policy "participants_update_self" on public.event_participants
  for update using (auth.uid() = user_id);

-- reports policies
create policy "reports_insert_self" on public.reports
  for insert with check (auth.uid() = user_id);

create policy "reports_select_self" on public.reports
  for select using (auth.uid() = user_id or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true
  ));

create policy "reports_update_admin" on public.reports
  for update using (
    exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true
    )
  );

-- Storage buckets (create in Storage if these inserts fail)
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('reports', 'reports', true)
on conflict (id) do nothing;

-- Storage policies
create policy "avatars_read" on storage.objects
  for select using (bucket_id = 'avatars');

create policy "avatars_write" on storage.objects
  for insert with check (bucket_id = 'avatars' and auth.role() = 'authenticated');

create policy "avatars_update" on storage.objects
  for update using (bucket_id = 'avatars' and auth.role() = 'authenticated');

create policy "reports_read" on storage.objects
  for select using (bucket_id = 'reports');

create policy "reports_write" on storage.objects
  for insert with check (bucket_id = 'reports' and auth.role() = 'authenticated');

create policy "reports_update" on storage.objects
  for update using (bucket_id = 'reports' and auth.role() = 'authenticated');
