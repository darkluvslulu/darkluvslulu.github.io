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

-- How people look: a colour (0-359 on the colour wheel), a banner, a status and a few words.
alter table public.profiles
  add column if not exists hue smallint,
  add column if not exists banner text,
  add column if not exists twitch text,
  add column if not exists status text not null default '',
  add column if not exists bio text not null default '';
alter table public.profiles drop constraint if exists profiles_look_check;
alter table public.profiles add constraint profiles_look_check check (
  (hue is null or hue between 0 and 359)
  and (banner is null or banner in ('glow', 'aurora', 'dusk', 'petals'))
  and (twitch is null or twitch ~ '^[a-z0-9_]{2,25}$')
  and char_length(status) <= 60 and char_length(bio) <= 300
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
-- A direct chat between two members is a channel only those two can see.
alter table public.channels
  add column if not exists dm_a uuid references public.profiles (id) on delete cascade,
  add column if not exists dm_b uuid references public.profiles (id) on delete cascade;
-- An emoji and a colour per channel. The starter channels get theirs once; after that they are yours to change.
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'channels' and column_name = 'emoji') then
    alter table public.channels add column emoji text, add column hue smallint;
    update public.channels c set emoji = v.emoji, hue = v.hue
    from (values ('general', '🌹', 325), ('tempo', '📅', 265), ('matter', '🧪', 200), ('luav', '🛡️', 150), ('sora', '🌙', 235)) v(name, emoji, hue)
    where c.name = v.name and c.dm_a is null;
  end if;
end $$;
alter table public.channels drop constraint if exists channels_look_check;
alter table public.channels add constraint channels_look_check check (
  (emoji is null or (char_length(emoji) between 1 and 12 and emoji !~ '[A-Za-z<>&[:space:]]'))
  and (hue is null or hue between 0 and 359)
);
alter table public.channels drop constraint if exists channels_dm_check;
alter table public.channels add constraint channels_dm_check check ((dm_a is null and dm_b is null) or dm_a < dm_b);
create unique index if not exists channels_dm_key on public.channels (dm_a, dm_b);

-- Replies stay within their channel. Pins are set through pin_message below.
alter table public.messages add column if not exists reply_to bigint, add column if not exists pinned_at timestamptz;
create unique index if not exists messages_id_channel_key on public.messages (id, channel_id);
alter table public.messages drop constraint if exists messages_reply_fkey;
alter table public.messages add constraint messages_reply_fkey
  foreign key (reply_to, channel_id) references public.messages (id, channel_id) on delete set null (reply_to);
create index if not exists messages_reply_idx on public.messages (reply_to) where reply_to is not null;
create index if not exists messages_pinned_idx on public.messages (channel_id) where pinned_at is not null;

create table if not exists public.reactions (
  id         bigint generated always as identity primary key,
  message_id bigint not null references public.messages (id) on delete cascade,
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  emoji      text not null check (emoji in ('👍', '❤️', '😂', '🔥', '🎉', '👀', '😮', '✅')),
  unique (message_id, user_id, emoji)
);

create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  title       text not null check (btrim(title) <> '' and char_length(title) <= 200),
  details     text not null default '' check (char_length(details) <= 4000),
  project     text not null default '' check (char_length(project) <= 32),
  status      text not null default 'todo' check (status in ('todo', 'doing', 'done')),
  assignee_id uuid references public.profiles (id) on delete set null,
  due_on      date,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create table if not exists public.announcements (
  id         uuid primary key default gen_random_uuid(),
  body       text not null check (btrim(body) <> '' and char_length(body) <= 2000),
  author_id  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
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

create or replace function private.can_see_channel(channel uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active() and exists (
    select 1 from public.channels where id = channel and (dm_a is null or auth.uid() in (dm_a, dm_b)))
$$;

-- A shared file is as private as the message it is in. Profile pictures are for every member.
-- A file without a message is visible to its owner only, so a direct chat's picture is never open to admins.
create or replace function private.can_see_file(file text) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active() and (
    split_part(file, '/', 1) = auth.uid()::text
    or exists (select 1 from public.profiles where avatar_path = file)
    or exists (select 1 from public.messages where media_path = file and private.can_see_channel(channel_id)))
$$;

-- Live topics: who is online, who is in a call, and typing and call reactions per channel.
create or replace function private.can_use_topic(topic text, kind text) returns boolean
language sql stable security definer set search_path = '' as $$
  select case
    when topic in ('calls', 'online') then kind = 'presence' and private.is_active()
    when topic ~ '^(chat|call):[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
      then kind = 'broadcast' and private.can_see_channel(split_part(topic, ':', 2)::uuid)
    else false
  end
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

-- What a name looks like, so that "Boss" can't be copied with a lookalike letter, a hidden character,
-- an accent, a space or a dot. The two lists pair up, letter by letter.
create or replace function private.name_key(name text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(
    translate(
      regexp_replace(lower(translate(normalize(name, NFKD),
        'АВЕЅІЈКМНОРСТУХԀΑΒΕΖΗΙΚΜΝΟΡΤΥΧ', 'abesijkmhopctyxdabezhikmnoptyx')), '[\u0300-\u036f]', '', 'g'),
      'авеѕіјкмнорстухԁґгαβεηικμνορτυχıᴀʙᴄᴅᴇɢʜɪᴊᴋʟᴍɴᴏᴘʀꜱᴛᴜᴠᴡʏᴢ01i|',
      'abesljkmhopctyxdrrabehlkmvoptuxlabcdeghljklmnoprstuvwyzolll'),
    '[[:space:][:punct:]\u200d\ufe00-\ufe0f]', '', 'g')
$$;

-- Runs with full access because people waiting for approval can't see the names already in use.
-- Names from before this rule stay as they are until they are changed.
create or replace function private.on_name_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare wanted text := private.name_key(new.display_name);
begin
  if tg_op = 'UPDATE' and new.display_name = old.display_name then return new; end if;
  if wanted = '' or new.display_name ~ '[\u0001-\u001f\u007f-\u00a0\u00ad\u034f\u061c\u115f\u1160\u17b4\u17b5\u180b-\u180f\u2000-\u200c\u200e\u200f\u2028-\u202f\u205f-\u206f\u2800\u3000\u3164\ufeff\uffa0\ufff0-\ufffb\U000e0000-\U000e0fff]' then
    raise exception 'Name has hidden characters' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(7001); -- two people can't take the same name at the same moment
  if wanted in (select private.name_key(n) from unnest(array['everyone', 'someone', 'former member', 'unknown member']) n)
     or exists (select 1 from public.profiles where id <> new.id and private.name_key(display_name) = wanted) then
    raise exception 'Name is taken' using errcode = '23505';
  end if;
  return new;
end
$$;
drop trigger if exists on_name_changed on public.profiles;
create trigger on_name_changed before insert or update of display_name on public.profiles
  for each row execute function private.on_name_changed();

revoke all on all functions in schema private from public;
grant execute on function private.is_active(), private.is_admin(), private.can_see_channel(uuid),
  private.can_see_file(text), private.can_use_topic(text, text) to authenticated;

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

-- Opens the direct chat with someone, making it the first time.
create or replace function public.open_dm(other uuid) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); found_id uuid;
begin
  if not private.is_active() or other = me
     or not exists (select 1 from public.profiles where id = other and active) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  insert into public.channels (name, dm_a, dm_b)
  values ('dm-' || left(replace(gen_random_uuid()::text, '-', ''), 29), least(me, other), greatest(me, other))
  on conflict (dm_a, dm_b) do nothing;
  select id into found_id from public.channels where dm_a = least(me, other) and dm_b = greatest(me, other);
  return found_id;
end
$$;

create or replace function public.pin_message(message bigint, pinned boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.messages set pinned_at = case when pinned then now() end
  where id = message and private.can_see_channel(channel_id);
  if not found then raise exception 'Not allowed' using errcode = '42501'; end if;
end
$$;
revoke all on function public.open_dm(uuid), public.pin_message(bigint, boolean) from public, anon;
grant execute on function public.open_dm(uuid), public.pin_message(bigint, boolean) to authenticated;

-- ---------- Access rules ----------------------------------------------------

alter table public.profiles enable row level security;
alter table public.channels enable row level security;
alter table public.messages enable row level security;
alter table public.reactions enable row level security;
alter table public.tasks enable row level security;
alter table public.announcements enable row level security;

-- Start from nothing, then allow only what the portal needs. Logged-out visitors get nothing.
revoke all on public.profiles, public.channels, public.messages, public.reactions, public.tasks, public.announcements
  from public, anon, authenticated;
grant select on public.profiles, public.channels, public.messages, public.reactions, public.tasks, public.announcements to authenticated;
grant insert (message_id, emoji), delete on public.reactions to authenticated;
grant insert (title, details, project, status, assignee_id, due_on), update (title, details, project, status, assignee_id, due_on), delete
  on public.tasks to authenticated;
grant insert (body), delete on public.announcements to authenticated;
grant update (display_name, avatar_path, hue, banner, status, bio, twitch) on public.profiles to authenticated;
grant insert (name, description, emoji, hue), update (name, description, emoji, hue), delete on public.channels to authenticated;
grant insert (channel_id, body, media_path, media_type, media_width, media_height, reply_to), update (body), delete on public.messages to authenticated;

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
  using ((select private.is_active()) and (dm_a is null or (select auth.uid()) in (dm_a, dm_b)));

drop policy if exists "admins add channels" on public.channels;
create policy "admins add channels" on public.channels for insert to authenticated
  with check ((select private.is_admin()));

drop policy if exists "admins edit channels" on public.channels;
create policy "admins edit channels" on public.channels for update to authenticated
  using ((select private.is_admin()) and dm_a is null) with check ((select private.is_admin()) and dm_a is null);

drop policy if exists "admins delete channels" on public.channels;
create policy "admins delete channels" on public.channels for delete to authenticated
  using ((select private.is_admin()) and dm_a is null);

drop policy if exists "read messages" on public.messages;
create policy "read messages" on public.messages for select to authenticated
  using ((select private.is_active()) and channel_id in (select id from public.channels)); -- only channels they can read

drop policy if exists "post as self" on public.messages;
create policy "post as self" on public.messages for insert to authenticated
  with check (
    author_id = (select auth.uid()) and (select private.is_active())
    and channel_id in (select id from public.channels)
    -- Only files from your own folder can be attached.
    and (media_path is null or split_part(media_path, '/', 1) = (select auth.uid())::text)
  );

drop policy if exists "edit own messages" on public.messages;
create policy "edit own messages" on public.messages for update to authenticated
  using (author_id = (select auth.uid()) and (select private.is_active()))
  with check (author_id = (select auth.uid()));

drop policy if exists "delete own or as admin" on public.messages;
create policy "delete own or as admin" on public.messages for delete to authenticated
  using ((author_id = (select auth.uid()) and (select private.is_active())) or ((select private.is_admin()) and channel_id in (select id from public.channels where dm_a is null)));

drop policy if exists "read reactions" on public.reactions;
create policy "read reactions" on public.reactions for select to authenticated
  using (message_id in (select id from public.messages where id = message_id));

drop policy if exists "react as self" on public.reactions;
create policy "react as self" on public.reactions for insert to authenticated
  with check (user_id = (select auth.uid()) and exists (select 1 from public.messages m where m.id = message_id));

drop policy if exists "take back own reactions" on public.reactions;
create policy "take back own reactions" on public.reactions for delete to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active()));

drop policy if exists "read tasks" on public.tasks;
create policy "read tasks" on public.tasks for select to authenticated using ((select private.is_active()));
drop policy if exists "add tasks" on public.tasks;
create policy "add tasks" on public.tasks for insert to authenticated
  with check (created_by = (select auth.uid()) and (select private.is_active()));
drop policy if exists "change tasks" on public.tasks;
create policy "change tasks" on public.tasks for update to authenticated
  using ((select private.is_active())) with check ((select private.is_active()));
drop policy if exists "delete own tasks or as admin" on public.tasks;
create policy "delete own tasks or as admin" on public.tasks for delete to authenticated
  using ((created_by = (select auth.uid()) and (select private.is_active())) or (select private.is_admin()));

drop policy if exists "read announcements" on public.announcements;
create policy "read announcements" on public.announcements for select to authenticated using ((select private.is_active()));
drop policy if exists "admins announce" on public.announcements;
create policy "admins announce" on public.announcements for insert to authenticated
  with check (author_id = (select auth.uid()) and (select private.is_admin()));
drop policy if exists "admins delete announcements" on public.announcements;
create policy "admins delete announcements" on public.announcements for delete to authenticated using ((select private.is_admin()));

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
  using (bucket_id = 'chat-media' and private.can_see_file(name));

drop policy if exists "staff upload to own folder" on storage.objects;
create policy "staff upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and split_part(name, '/', 1) = (select auth.uid())::text and (select private.is_active()));

drop policy if exists "staff delete own media, admins any" on storage.objects;
drop policy if exists "staff delete own media" on storage.objects;
create policy "staff delete own media" on storage.objects for delete to authenticated
  using (bucket_id = 'chat-media' and split_part(name, '/', 1) = (select auth.uid())::text and (select private.is_active()));

-- Files that no message or profile uses any more: from deleted accounts, channels and messages.
-- Only the staff Edge Function can ask, and it deletes them. New files are left alone, as their message may be on its way.
create or replace function public.unused_files() returns setof text
language sql stable security definer set search_path = '' as $$
  select o.name from storage.objects o
  where o.bucket_id = 'chat-media' and o.created_at < now() - interval '1 hour'
    and not exists (select 1 from public.messages m where m.media_path = o.name)
    and not exists (select 1 from public.profiles p where p.avatar_path = o.name)
  order by o.created_at limit 1000
$$;
revoke all on function public.unused_files() from public, anon, authenticated;
grant execute on function public.unused_files() to service_role;

-- ---------- Live updates ----------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['profiles', 'channels', 'messages', 'reactions', 'tasks', 'announcements'] loop
    if not exists (select 1 from pg_publication_tables
                   where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end
$$;

-- Live signals between approved members only; private.can_use_topic says who may use which.
drop policy if exists "staff see who is in calls" on realtime.messages;
create policy "staff see who is in calls" on realtime.messages for select to authenticated
  using (private.can_use_topic((select realtime.topic()), extension));

drop policy if exists "staff announce their calls" on realtime.messages;
create policy "staff announce their calls" on realtime.messages for insert to authenticated
  with check (private.can_use_topic((select realtime.topic()), extension));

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
grant select on public.profiles, public.channels to service_role;

-- What was announced lately, so that nobody can make everyone's phone buzz over and over.
create table if not exists public.push_log (
  id bigint generated always as identity primary key,
  sender uuid not null references public.profiles (id) on delete cascade,
  about text not null,
  sent_at timestamptz not null default now()
);
create index if not exists push_log_about on public.push_log (about, sent_at);
create index if not exists push_log_sender on public.push_log (sender, sent_at);
alter table public.push_log enable row level security;
revoke all on public.push_log from anon, authenticated;

-- True when this may be announced now: once per subject in the given time, and 20 a minute per member.
create or replace function public.claim_push(from_member uuid, subject text, gap_seconds integer) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  perform pg_advisory_xact_lock(7002);
  delete from public.push_log where sent_at < now() - interval '1 day';
  if exists (select 1 from public.push_log where about = subject and sent_at > now() - make_interval(secs => gap_seconds))
     or (select count(*) from public.push_log where sender = from_member and sent_at > now() - interval '1 minute') >= 20 then
    return false;
  end if;
  insert into public.push_log (sender, about) values (from_member, subject);
  return true;
end
$$;
revoke all on function public.claim_push(uuid, text, integer) from public, anon, authenticated;
grant execute on function public.claim_push(uuid, text, integer) to service_role;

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

insert into public.channels (name, description, emoji, hue)
select v.name, v.description, v.emoji, v.hue
from (values
  ('general', 'Everything ROZE', '🌹', 325),
  ('tempo', 'TEMPO development', '📅', 265),
  ('matter', 'MATTER development', '🧪', 200),
  ('luav', 'LUAV development', '🛡️', 150)
) as v (name, description, emoji, hue)
where not exists (select 1 from public.channels);

commit;

-- Make the API pick up the new tables straight away.
notify pgrst, 'reload schema';
