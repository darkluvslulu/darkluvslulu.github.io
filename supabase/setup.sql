-- ROZE staff portal: tables, access rules and live updates.
-- Run in the Supabase dashboard: SQL Editor -> New query -> paste -> Run.
-- Safe to run again; it never deletes members, channels or messages.
--
-- The website's code and publishable key are public, so THIS file is the security
-- boundary: every read and write is checked here, whatever the page does.

begin;

-- ---------- Tables ----------------------------------------------------------

create table if not exists public.profiles (
  id           uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (display_name = btrim(display_name) and char_length(display_name) between 1 and 40),
  role         text not null default 'staff' check (role in ('admin', 'staff')),
  active       boolean not null default false,
  created_at   timestamptz not null default now()
);
-- Nobody can take a name that is already in use.
create unique index if not exists profiles_display_name_key on public.profiles (lower(display_name));

-- Profile picture: a file in the member's own folder of the private bucket set up below.
alter table public.profiles add column if not exists avatar_path text;
alter table public.profiles drop constraint if exists profiles_avatar_check;
alter table public.profiles add constraint profiles_avatar_check check (
  avatar_path is null
  or (split_part(avatar_path, '/', 1) = id::text and avatar_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.jpg$')
);

create table if not exists public.channels (
  id          uuid primary key default gen_random_uuid(),
  name        text not null unique check (name ~ '^[a-z0-9]([a-z0-9-]{0,30}[a-z0-9])?$'),
  description text not null default '' check (char_length(description) <= 200),
  created_at  timestamptz not null default now()
);

create table if not exists public.messages (
  id         bigint generated always as identity primary key,
  channel_id uuid not null references public.channels (id) on delete cascade,
  author_id  uuid default auth.uid() references public.profiles (id) on delete set null,
  body       text not null default '',
  created_at timestamptz not null default now(),
  edited_at  timestamptz
);
-- A message can carry one picture or video, stored in the private bucket set up below.
alter table public.messages
  add column if not exists media_path   text unique,
  add column if not exists media_type   text,
  add column if not exists media_width  integer,
  add column if not exists media_height integer;
alter table public.messages alter column body set default '';
alter table public.messages
  drop constraint if exists messages_body_check,
  drop constraint if exists messages_content_check,
  drop constraint if exists messages_media_check;
alter table public.messages
  add constraint messages_content_check
    check (char_length(body) <= 4000 and (btrim(body) <> '' or media_path is not null)),
  add constraint messages_media_check check (
    num_nulls(media_path, media_type, media_width, media_height) = 4
    or (
      num_nulls(media_path, media_type, media_width, media_height) = 0
      and media_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{3,4}$'
      and media_type in ('image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime')
      and media_width between 1 and 20000
      and media_height between 1 and 20000
    )
  );
create index if not exists messages_channel_idx on public.messages (channel_id, id desc);
create index if not exists messages_author_idx on public.messages (author_id);

-- ---------- Helpers (in a schema the API does not expose) --------------------

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

create or replace function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active)
$$;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = auth.uid() and active and role = 'admin')
$$;

-- Anyone may sign up, so a new account gets a profile with NO access until an admin approves it.
-- The name is a neutral placeholder: nobody's email or real name is shown to other members.
drop trigger if exists on_staff_user_created on auth.users;
drop function if exists private.on_user_created();
drop function if exists private.create_profile(uuid, text);

create or replace function private.on_user_confirmed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, 'member-' || left(replace(gen_random_uuid()::text, '-', ''), 8))
  on conflict (id) do nothing;
  return new;
end
$$;

create or replace function private.on_message_updated() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.body is distinct from old.body then new.edited_at := now(); end if;
  return new;
end
$$;

revoke all on all functions in schema private from public;
grant execute on function private.is_active(), private.is_admin() to authenticated;

-- Only verified emails count, so junk sign-ups never reach the member list.
drop trigger if exists on_staff_user_confirmed on auth.users;
create trigger on_staff_user_confirmed after insert or update of email_confirmed_at on auth.users
  for each row when (new.email_confirmed_at is not null) execute function private.on_user_confirmed();

drop trigger if exists on_message_updated on public.messages;
create trigger on_message_updated before update on public.messages
  for each row execute function private.on_message_updated();

-- Accounts that already existed before this script ran. On a brand-new project the oldest one
-- becomes the admin. This happens only here, never through a sign-up.
do $$
declare is_new boolean := not exists (select 1 from public.profiles);
begin
  insert into public.profiles (id, display_name)
  select id, 'member-' || left(replace(gen_random_uuid()::text, '-', ''), 8)
  from auth.users where email_confirmed_at is not null
  on conflict (id) do nothing;
  if is_new then
    update public.profiles set role = 'admin', active = true
    where id = (select id from auth.users where email_confirmed_at is not null order by created_at limit 1);
  end if;
end
$$;

-- Admins change other people's role and access through this function only.
-- You cannot change yourself, so there is always at least one admin left.
create or replace function public.set_member(member uuid, new_role text, new_active boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  -- Lock first, so two admins cannot remove each other at the same moment.
  lock table public.profiles in share row exclusive mode;
  if not private.is_admin() then
    raise exception 'Only admins can manage members' using errcode = '42501';
  end if;
  if member = auth.uid() then
    raise exception 'You cannot change your own access' using errcode = '42501';
  end if;
  update public.profiles set role = new_role, active = new_active where id = member;
  if not found then raise exception 'Member not found' using errcode = 'P0002'; end if;
end
$$;
revoke all on function public.set_member(uuid, text, boolean) from public, anon;
grant execute on function public.set_member(uuid, text, boolean) to authenticated;

-- ---------- Access rules ----------------------------------------------------

alter table public.profiles enable row level security;
alter table public.channels enable row level security;
alter table public.messages enable row level security;

-- Start from nothing, then allow only what the portal needs. Logged-out visitors get nothing.
revoke all on public.profiles, public.channels, public.messages from public, anon, authenticated;
grant select on public.profiles, public.channels, public.messages to authenticated;
grant update (display_name, avatar_path) on public.profiles to authenticated;
grant insert (name, description), update (name, description), delete on public.channels to authenticated;
grant insert (channel_id, body, media_path, media_type, media_width, media_height), update (body), delete on public.messages to authenticated;

drop policy if exists "read profiles" on public.profiles;
create policy "read profiles" on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (select private.is_active()));

-- Members can rename themselves. Someone still waiting can swap the placeholder for a name, once.
drop policy if exists "rename self" on public.profiles;
create policy "rename self" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and ((select private.is_active()) or display_name ~ '^member-[0-9a-f]{8}$'))
  with check (id = (select auth.uid()));

drop policy if exists "read channels" on public.channels;
create policy "read channels" on public.channels for select to authenticated
  using ((select private.is_active()));

drop policy if exists "admins add channels" on public.channels;
create policy "admins add channels" on public.channels for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "admins edit channels" on public.channels;
create policy "admins edit channels" on public.channels for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

drop policy if exists "admins delete channels" on public.channels;
create policy "admins delete channels" on public.channels for delete to authenticated
  using ((select private.is_admin()));

drop policy if exists "read messages" on public.messages;
create policy "read messages" on public.messages for select to authenticated
  using ((select private.is_active()));

drop policy if exists "post as self" on public.messages;
create policy "post as self" on public.messages for insert to authenticated
  with check (
    author_id = (select auth.uid()) and (select private.is_active())
    -- Only files from your own folder can be attached.
    and (media_path is null or split_part(media_path, '/', 1) = (select auth.uid())::text)
  );

drop policy if exists "edit own messages" on public.messages;
create policy "edit own messages" on public.messages for update to authenticated
  using (author_id = (select auth.uid()) and (select private.is_active()))
  with check (author_id = (select auth.uid()));

drop policy if exists "delete own or as admin" on public.messages;
create policy "delete own or as admin" on public.messages for delete to authenticated
  using ((author_id = (select auth.uid()) and (select private.is_active())) or (select private.is_admin()));

-- ---------- Pictures and videos ----------------------------------------------

-- Private: files open only through short-lived links that members can request.
-- Real pictures and videos only; SVG is left out because it can contain scripts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-media', 'chat-media', false, 52428800,
        array['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "staff view chat media" on storage.objects;
create policy "staff view chat media" on storage.objects for select to authenticated
  using (bucket_id = 'chat-media' and (select private.is_active()));

drop policy if exists "staff upload to own folder" on storage.objects;
create policy "staff upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and split_part(name, '/', 1) = (select auth.uid())::text and (select private.is_active()));

drop policy if exists "staff delete own media, admins any" on storage.objects;
create policy "staff delete own media, admins any" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-media' and (
    (split_part(name, '/', 1) = (select auth.uid())::text and (select private.is_active())) or (select private.is_admin())
  ));

-- ---------- Live updates ----------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['profiles', 'channels', 'messages'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end
$$;

-- Who is in a call is shared live between approved members only (the private "calls" topic).
drop policy if exists "staff see who is in calls" on realtime.messages;
create policy "staff see who is in calls" on realtime.messages for select to authenticated
  using ((select realtime.topic()) = 'calls' and extension = 'presence' and (select private.is_active()));

drop policy if exists "staff announce their calls" on realtime.messages;
create policy "staff announce their calls" on realtime.messages for insert to authenticated
  with check ((select realtime.topic()) = 'calls' and extension = 'presence' and (select private.is_active()));

-- ---------- Notifications while the portal is closed --------------------------
-- Members can't read these tables at all; only the staff Edge Function can.

create table if not exists public.push_devices (
  endpoint text primary key check (endpoint ~ '^https://' and length(endpoint) <= 1000),
  user_id uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null check (length(p256dh) <= 100),
  auth text not null check (length(auth) <= 40),
  created_at timestamptz not null default now()
);
create index if not exists push_devices_user on public.push_devices (user_id);

-- One signing key, made by the function the first time it is needed.
create table if not exists public.push_key (
  only_one boolean primary key default true check (only_one),
  public_key text not null,
  private_key jsonb not null
);

alter table public.push_devices enable row level security;
alter table public.push_key enable row level security;
revoke all on public.push_devices, public.push_key from anon, authenticated;
grant select, delete on public.push_devices to service_role;
grant select, insert on public.push_key to service_role;
grant select on public.profiles to service_role;

-- A browser belongs to whoever signed in on it last. Each member keeps their 10 newest devices.
create or replace function public.save_push_device(device_endpoint text, device_p256dh text, device_auth text)
returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.push_devices where endpoint = device_endpoint;
  insert into public.push_devices (endpoint, user_id, p256dh, auth)
  values (device_endpoint, (select auth.uid()), device_p256dh, device_auth);
  delete from public.push_devices where user_id = (select auth.uid()) and endpoint not in (
    select d.endpoint from public.push_devices d where d.user_id = (select auth.uid())
    order by (d.endpoint = device_endpoint) desc, d.created_at desc limit 10);
end
$$;

create or replace function public.forget_push_device(device_endpoint text)
returns void language sql security definer set search_path = '' as $$
  delete from public.push_devices where endpoint = device_endpoint and user_id = (select auth.uid());
$$;

revoke all on function public.save_push_device(text, text, text), public.forget_push_device(text) from public, anon;
grant execute on function public.save_push_device(text, text, text), public.forget_push_device(text) to authenticated;

-- ---------- Starter channels (only when there are none) ----------------------

insert into public.channels (name, description)
select v.name, v.description
from (values
  ('general', 'Everything ROZE'),
  ('tempo', 'TEMPO development'),
  ('matter', 'MATTER development'),
  ('luav', 'LUAV development')
) as v (name, description)
where not exists (select 1 from public.channels);

commit;

-- Make the API pick up the new tables straight away.
notify pgrst, 'reload schema';
