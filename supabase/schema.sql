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

-- One report per user per task. The API checks this before insert, but
-- only the unique index makes concurrent submits from two devices safe.
-- If duplicate rows already exist, clean them up before applying.
create unique index if not exists reports_user_task_unique
  on public.reports (user_id, task_id);

-- RLS
alter table public.profiles enable row level security;
alter table public.events enable row level security;
alter table public.tasks enable row level security;
alter table public.event_participants enable row level security;
alter table public.reports enable row level security;

-- profiles policies
drop policy if exists "profiles_select_all" on public.profiles;
create policy "profiles_select_all" on public.profiles
  for select using (true);

drop policy if exists "profiles_insert_self" on public.profiles;
create policy "profiles_insert_self" on public.profiles
  for insert with check (auth.uid() = id);

drop policy if exists "profiles_update_self" on public.profiles;
create policy "profiles_update_self" on public.profiles
  for update using (auth.uid() = id);

drop policy if exists "profiles_admin_update" on public.profiles;
create policy "profiles_admin_update" on public.profiles
  for update using (
    exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true
    )
  );

-- events policies
drop policy if exists "events_select_all" on public.events;
create policy "events_select_all" on public.events
  for select using (true);

drop policy if exists "events_admin_all" on public.events;
create policy "events_admin_all" on public.events
  for all using (
    exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true
    )
  );

-- tasks policies
drop policy if exists "tasks_select_all" on public.tasks;
create policy "tasks_select_all" on public.tasks
  for select using (true);

drop policy if exists "tasks_admin_all" on public.tasks;
create policy "tasks_admin_all" on public.tasks
  for all using (
    exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true
    )
  );

-- event participants policies
drop policy if exists "participants_select_all" on public.event_participants;
create policy "participants_select_all" on public.event_participants
  for select using (true);

drop policy if exists "participants_insert_self" on public.event_participants;
create policy "participants_insert_self" on public.event_participants
  for insert with check (auth.uid() = user_id);

drop policy if exists "participants_update_self" on public.event_participants;
create policy "participants_update_self" on public.event_participants
  for update using (auth.uid() = user_id);

-- reports policies
drop policy if exists "reports_insert_self" on public.reports;
create policy "reports_insert_self" on public.reports
  for insert with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.event_participants ep
      where ep.event_id = reports.event_id
        and ep.user_id = auth.uid()
        and ep.status = 'joined'
    )
    and exists (
      select 1 from public.tasks t
      where t.id = reports.task_id and t.event_id = reports.event_id
    )
  );

drop policy if exists "reports_select_self" on public.reports;
create policy "reports_select_self" on public.reports
  for select using (auth.uid() = user_id or exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true
  ));

drop policy if exists "reports_update_admin" on public.reports;
create policy "reports_update_admin" on public.reports
  for update using (
    exists (
      select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true
    )
  );

-- Integrity guards -------------------------------------------------------
-- 1) Points and the admin flag cannot be changed by the profile owner via
--    REST; only an admin caller may change them (the moderation RPC below
--    runs on behalf of an admin and is allowed through).
create or replace function public.protect_profile_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null
     and not exists (
       select 1 from public.profiles p
       where p.id = auth.uid() and p.is_admin = true
     )
     and (
       new.is_admin is distinct from old.is_admin
       or new.points_total is distinct from old.points_total
       or new.points_week is distinct from old.points_week
       or new.points_month is distinct from old.points_month
       or new.week_key is distinct from old.week_key
       or new.month_key is distinct from old.month_key
     )
  then
    raise exception 'Недостаточно прав для изменения очков и роли пользователя';
  end if;
  return new;
end;
$$;

drop trigger if exists protect_profile_columns on public.profiles;
create trigger protect_profile_columns
  before update on public.profiles
  for each row execute function public.protect_profile_columns();

-- 2) Profile row is created by a trigger at sign-up time, so registration
--    also works when email confirmation is enabled (no session yet). The
--    client then upserts name/city once a session exists.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, username, name)
  values (
    new.id,
    coalesce(new.email, new.id::text),
    coalesce(
      new.raw_user_meta_data ->> 'full_name',
      split_part(coalesce(new.email, ''), '@', 1)
    )
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- 3) Atomic moderation: locks the report row, blocks self-moderation and
--    awards points exactly once with an atomic counter increment.
--    Week keys use ISO format and must match lib/date-keys.ts.
create or replace function public.moderate_report(
  p_report_id uuid,
  p_approve boolean,
  p_reason text default null
)
returns public.reports
language plpgsql
security definer
set search_path = public
as $$
declare
  v_report public.reports%rowtype;
  v_task public.tasks%rowtype;
  v_points integer;
  v_week_key text := to_char(now(), 'IYYY') || '-W' || to_char(now(), 'IW');
  v_month_key text := to_char(now(), 'YYYY-MM');
begin
  if auth.uid() is null or not exists (
    select 1 from public.profiles p where p.id = auth.uid() and p.is_admin = true
  ) then
    raise exception 'Модерация доступна только администратору';
  end if;

  select * into v_report from public.reports where id = p_report_id for update;
  if not found then
    raise exception 'Отчет не найден';
  end if;

  if v_report.user_id = auth.uid() then
    raise exception 'Нельзя модерировать собственный отчет';
  end if;

  if not p_approve then
    if v_report.moderation_status = 'approved' and coalesce(v_report.points_awarded, 0) > 0 then
      raise exception 'Нельзя отклонить одобренный отчет';
    end if;
    update public.reports
       set moderation_status = 'rejected',
           moderation_reason = p_reason,
           moderated_by = auth.uid(),
           moderated_at = now()
     where id = p_report_id
     returning * into v_report;
    return v_report;
  end if;

  if v_report.moderation_status = 'approved' and coalesce(v_report.points_awarded, 0) > 0 then
    return v_report;
  end if;

  select * into v_task from public.tasks where id = v_report.task_id;
  if not found then
    raise exception 'Задание отчета не найдено';
  end if;
  v_points := coalesce(v_task.points, 0);

  update public.reports
     set moderation_status = 'approved',
         moderation_reason = null,
         points_awarded = v_points,
         moderated_by = auth.uid(),
         moderated_at = now()
   where id = p_report_id
   returning * into v_report;

  update public.profiles
     set points_total = points_total + v_points,
         points_week = case when week_key = v_week_key then points_week + v_points else v_points end,
         points_month = case when month_key = v_month_key then points_month + v_points else v_points end,
         week_key = v_week_key,
         month_key = v_month_key
   where id = v_report.user_id;

  return v_report;
end;
$$;

revoke all on function public.moderate_report(uuid, boolean, text) from public;
grant execute on function public.moderate_report(uuid, boolean, text) to authenticated;

-- Storage buckets (create in Storage if these inserts fail)
insert into storage.buckets (id, name, public)
values ('avatars', 'avatars', true)
on conflict (id) do nothing;

insert into storage.buckets (id, name, public)
values ('reports', 'reports', true)
on conflict (id) do nothing;

-- Storage policies
drop policy if exists "avatars_read" on storage.objects;
create policy "avatars_read" on storage.objects
  for select using (bucket_id = 'avatars');

drop policy if exists "avatars_write" on storage.objects;
create policy "avatars_write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "avatars_update" on storage.objects;
create policy "avatars_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "reports_read" on storage.objects;
create policy "reports_read" on storage.objects
  for select using (bucket_id = 'reports');

drop policy if exists "reports_write" on storage.objects;
create policy "reports_write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'reports' and (storage.foldername(name))[1] = auth.uid()::text);

drop policy if exists "reports_update" on storage.objects;
create policy "reports_update" on storage.objects
  for update to authenticated
  using (bucket_id = 'reports' and (storage.foldername(name))[1] = auth.uid()::text)
  with check (bucket_id = 'reports' and (storage.foldername(name))[1] = auth.uid()::text);
