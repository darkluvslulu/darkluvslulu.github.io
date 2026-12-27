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
-- A message can carry one picture, video or voice message, stored in the private bucket set up below.
alter table public.messages
  add column if not exists media_path   text unique,
  add column if not exists media_type   text,
  add column if not exists media_width  integer,
  add column if not exists media_height integer,
  -- Voice messages only: how loud each part is, one hex digit per bar. Their width is the length in seconds.
  add column if not exists media_wave   text;
alter table public.messages alter column body set default '';
alter table public.messages
  drop constraint if exists messages_body_check,
  drop constraint if exists messages_content_check,
  drop constraint if exists messages_media_check,
  drop constraint if exists messages_wave_check;
alter table public.messages
  add constraint messages_content_check
    check (char_length(body) <= 4000 and (btrim(body) <> '' or media_path is not null)),
  add constraint messages_media_check check (
    num_nulls(media_path, media_type, media_width, media_height) = 4
    or (
      num_nulls(media_path, media_type, media_width, media_height) = 0
      and media_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.[a-z0-9]{3,4}$'
      and media_type in ('image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime', 'audio/mp4')
      and media_width between 1 and 20000
      and media_height between 1 and 20000
    )
  ),
  add constraint messages_wave_check check (media_wave is null or (media_type is not distinct from 'audio/mp4' and media_wave ~ '^[0-9a-f]{8,48}$'));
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

-- ---------- Roles, private channels and voice channels ----------
-- Access:  admin > staff > member. A member sees only what is open to everyone.
-- Tier, title and department are how the directory is ordered and worded; they give no access.
alter table public.profiles drop constraint if exists profiles_role_check;
alter table public.profiles add constraint profiles_role_check check (role in ('admin', 'staff', 'member'));
alter table public.profiles alter column role set default 'member';
alter table public.profiles
  add column if not exists tier text not null default 'staff',
  add column if not exists title text not null default '',
  add column if not exists department text not null default '',
  add column if not exists muted_until timestamptz;
alter table public.profiles drop constraint if exists profiles_place_check;
alter table public.profiles add constraint profiles_place_check check (
  tier in ('founder', 'executive', 'management', 'staff') and char_length(title) <= 60 and char_length(department) <= 40
);

create table if not exists public.channel_members (
  channel_id uuid not null references public.channels (id) on delete cascade,
  member_id  uuid not null references public.profiles (id) on delete cascade,
  primary key (channel_id, member_id)
);
create index if not exists channel_members_member_idx on public.channel_members (member_id);

-- Channels from before this stay staff-only, so that a new member never sees old conversations.
-- The voice channels are added once; after that they are yours to rename or delete.
do $$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'channels' and column_name = 'kind') then
    alter table public.channels
      add column kind text not null default 'text',
      add column access text not null default 'staff',
      add column section text not null default '',
      add column announce boolean not null default false,
      add column max_people smallint,
      add column position smallint not null default 0;
    insert into public.channels (name, description, kind, access, section, position)
    values
      ('general-voice', 'Talk about anything', 'voice', 'everyone', 'General', 1),
      ('lounge', 'Drop in and hang out', 'voice', 'everyone', 'General', 2),
      ('gaming', 'Play together', 'voice', 'everyone', 'Community', 3),
      ('media', 'Watch and listen together', 'voice', 'everyone', 'Community', 4),
      ('staff-lounge', 'Staff only', 'voice', 'staff', 'Staff', 5),
      ('management', 'Admins only', 'voice', 'admins', 'Staff', 6)
    on conflict (name) do nothing;
  end if;
end $$;
alter table public.channels drop constraint if exists channels_kind_check;
alter table public.channels add constraint channels_kind_check check (
  kind in ('text', 'voice') and access in ('everyone', 'staff', 'admins', 'members')
  and char_length(section) <= 32 and (max_people is null or max_people between 2 and 99)
);

alter table public.announcements add column if not exists audience text not null default 'staff';
alter table public.announcements drop constraint if exists announcements_audience_check;
alter table public.announcements add constraint announcements_audience_check check (audience in ('staff', 'everyone'));

create table if not exists public.events (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (btrim(title) <> '' and char_length(title) <= 120),
  details    text not null default '' check (char_length(details) <= 2000),
  starts_at  timestamptz not null,
  audience   text not null default 'staff' check (audience in ('staff', 'everyone')),
  created_by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create table if not exists public.event_going (
  event_id uuid not null references public.events (id) on delete cascade,
  user_id  uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  primary key (event_id, user_id)
);

-- How far each member has read, so unread marks survive closing the portal.
create table if not exists public.channel_reads (
  user_id    uuid not null references public.profiles (id) on delete cascade,
  channel_id uuid not null references public.channels (id) on delete cascade,
  last_id    bigint not null,
  primary key (user_id, channel_id)
);

-- What members report to the admins. The words are copied, so deleting the message doesn't hide it.
create table if not exists public.reports (
  id          uuid primary key default gen_random_uuid(),
  reporter_id uuid references public.profiles (id) on delete set null,
  member_id   uuid references public.profiles (id) on delete set null,
  message_id  bigint references public.messages (id) on delete set null,
  excerpt     text not null default '',
  reason      text not null check (btrim(reason) <> '' and char_length(reason) <= 500),
  status      text not null default 'open' check (status in ('open', 'closed')),
  created_at  timestamptz not null default now()
);

-- What visitors send through the website's contact form. Only admins can read it.
create table if not exists public.enquiries (
  id         uuid primary key default gen_random_uuid(),
  name       text not null check (btrim(name) <> '' and char_length(name) <= 100),
  email      text not null check (email ~ '^[^\s@]+@[^\s@]+\.[^\s@]{2,}$' and char_length(email) <= 254),
  subject    text not null check (btrim(subject) <> '' and char_length(subject) <= 150),
  message    text not null check (char_length(btrim(message)) >= 10 and char_length(message) <= 5000),
  status     text not null default 'open' check (status in ('open', 'closed')),
  created_at timestamptz not null default now()
);

-- News on the public website: anyone can read it, only admins write it.
create table if not exists public.news (
  id         uuid primary key default gen_random_uuid(),
  title      text not null check (btrim(title) <> '' and char_length(title) <= 120),
  body       text not null check (btrim(body) <> '' and char_length(body) <= 5000),
  venture    text check (venture in ('tempo', 'matter', 'luav', 'sora', 'faultline', 'lumora')),
  created_at timestamptz not null default now()
);
create index if not exists news_created_idx on public.news (created_at desc);

-- Lockdown: while it is on, only admins can write, call or let people in.
create table if not exists public.site_state (
  only_one  boolean primary key default true check (only_one),
  locked_at timestamptz,
  locked_by uuid references public.profiles (id) on delete set null
);
insert into public.site_state (only_one) values (true) on conflict do nothing;

-- What admins did. Written by the triggers below only: nobody can add, change or remove a line through the portal.
-- Names are copied, so a line still makes sense after someone's account is deleted.
create table if not exists public.admin_log (
  id         bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  actor_id   uuid,
  actor      text not null,
  action     text not null,
  target     text not null default '',
  detail     text not null default ''
);

create index if not exists messages_channel_idx on public.messages (channel_id, id desc);
create index if not exists messages_author_idx on public.messages (author_id);

-- ---------- Helpers (in a schema the API does not expose) --------------------

create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to authenticated;

-- Two-step login is each person's choice, admins included. Once it's on, a login opens nothing until the code
-- from their app was given. "aal2" in a login means it was.
create or replace function private.login_is_enough() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', 'aal1') = 'aal2'
    or not exists (select 1 from auth.mfa_factors where user_id = auth.uid() and status = 'verified')
$$;

create or replace function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.login_is_enough() and exists (select 1 from public.profiles where id = auth.uid() and active)
$$;

create or replace function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.login_is_enough() and exists (select 1 from public.profiles where id = auth.uid() and active and role = 'admin')
$$;

create or replace function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.login_is_enough() and exists (select 1 from public.profiles where id = auth.uid() and active and role in ('admin', 'staff'))
$$;

-- False for everyone but admins during a lockdown.
create or replace function private.may_write() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_admin() or not exists (select 1 from public.site_state where locked_at is not null)
$$;

-- An admin can pause someone's messages and microphone for a while.
create or replace function private.may_talk() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.login_is_enough() and exists (select 1 from public.profiles where id = auth.uid() and active and (muted_until is null or muted_until < now()))
$$;

-- THE rule for who may open a channel. Direct chats are for their two people, not even admins.
create or replace function private.may_open(member uuid, channel uuid, access text, dm_a uuid, dm_b uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p where p.id = member and p.active and case
      when dm_a is not null then member in (dm_a, dm_b)
      when p.role = 'admin' or access = 'everyone' then true
      when access = 'staff' then p.role = 'staff'
      when access = 'members' then exists (select 1 from public.channel_members m where m.channel_id = channel and m.member_id = member)
      else false
    end)
$$;

create or replace function private.can_see_channel(channel uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.login_is_enough() and exists (
    select 1 from public.channels c where c.id = channel and private.may_open(auth.uid(), c.id, c.access, c.dm_a, c.dm_b))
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
  if exists (select 1 from public.site_state where locked_at is not null)
     and not exists (select 1 from public.profiles where id = new.id) then
    raise exception 'New accounts are closed';
  end if;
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

-- Nobody, and no script in someone's browser, can flood a channel.
create or replace function private.on_message_added() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is not null and (select count(*) from (
    select 1 from public.messages where author_id = auth.uid() and created_at > now() - interval '10 seconds' limit 15) recent) >= 15 then
    raise exception 'Too many messages' using errcode = 'PT429';
  end if;
  return new;
end
$$;
drop trigger if exists on_message_added on public.messages;
create trigger on_message_added before insert on public.messages
  for each row execute function private.on_message_added();

revoke all on all functions in schema private from public;
grant execute on function private.is_active(), private.is_admin(), private.is_staff(), private.may_talk(),
  private.login_is_enough(), private.may_write(),
  private.may_open(uuid, uuid, text, uuid, uuid), private.can_see_channel(uuid),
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

-- Where someone stands in the directory. Admins only, and it can be yourself: it gives no access.
create or replace function public.set_member_place(member uuid, new_tier text, new_title text, new_department text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins can do this' using errcode = '42501'; end if;
  update public.profiles set tier = new_tier, title = btrim(new_title), department = btrim(new_department) where id = member;
  if not found then raise exception 'Member not found' using errcode = 'P0002'; end if;
end
$$;

-- Pauses someone's messages and microphone; 0 minutes ends it. Not for yourself or another admin.
create or replace function public.set_timeout(member uuid, minutes integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() or minutes not between 0 and 40320 then raise exception 'Not allowed' using errcode = '42501'; end if;
  update public.profiles set muted_until = case when minutes > 0 then now() + make_interval(mins => minutes) end
  where id = member and id <> auth.uid() and role <> 'admin';
  if not found then raise exception 'Not allowed' using errcode = '42501'; end if;
end
$$;

-- Reports a member, or a message the reporter can see. Ten an hour at most.
create or replace function public.report(about_member uuid, about_message bigint, why text) returns void
language plpgsql security definer set search_path = '' as $$
declare said text := ''; who uuid := about_member;
begin
  if not private.is_active() then raise exception 'Not allowed' using errcode = '42501'; end if;
  if about_message is not null then
    select left(body, 1000), author_id into said, who from public.messages where id = about_message and private.can_see_channel(channel_id);
    if not found then raise exception 'Not allowed' using errcode = '42501'; end if;
  elsif not exists (select 1 from public.profiles where id = about_member) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if (select count(*) from public.reports where reporter_id = auth.uid() and created_at > now() - interval '1 hour') >= 10 then
    raise exception 'Too many reports' using errcode = 'PT429';
  end if;
  insert into public.reports (reporter_id, member_id, message_id, excerpt, reason) values (auth.uid(), who, about_message, said, why);
end
$$;

create or replace function public.mark_read(channel uuid, upto bigint) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.can_see_channel(channel) then raise exception 'Not allowed' using errcode = '42501'; end if;
  insert into public.channel_reads (user_id, channel_id, last_id) values (auth.uid(), channel, upto)
  on conflict (user_id, channel_id) do update set last_id = greatest(public.channel_reads.last_id, excluded.last_id);
end
$$;

-- These two run with the caller's own rights, so the access rules below decide what they can count.
-- A channel never opened counts its last three days.
create or replace function public.unread() returns table (channel_id uuid, unread integer)
language sql stable set search_path = '' as $$
  select c.id, n.unread from public.channels c
  left join public.channel_reads r on r.channel_id = c.id and r.user_id = auth.uid()
  cross join lateral (
    select count(*)::integer as unread from (
      select 1 from public.messages m
      where m.channel_id = c.id and m.author_id is distinct from auth.uid()
        and m.id > coalesce(r.last_id, 0) and (r.last_id is not null or m.created_at > now() - interval '3 days')
      limit 100) x) n
  where n.unread > 0
$$;

-- Messages meant for the caller: direct ones, replies to them, and likely mentions (the page checks the exact name).
create or replace function public.inbox() returns table (id bigint, channel_id uuid, author_id uuid, body text, media_type text, created_at timestamptz, kind text, seen boolean)
language sql stable set search_path = '' as $$
  select x.id, x.channel_id, x.author_id, left(x.body, 500), x.media_type, x.created_at, x.kind, x.id <= coalesce(r.last_id, 0)
  from (
    select m.*, case
      when c.dm_a is not null then 'direct'
      when q.author_id = auth.uid() then 'reply'
      when strpos(lower(m.body), '@everyone') > 0 or strpos(lower(m.body), '@' || lower(me.display_name)) > 0 then 'mention'
    end as kind
    from public.messages m
    join public.channels c on c.id = m.channel_id
    join public.profiles me on me.id = auth.uid()
    left join public.messages q on q.id = m.reply_to
    where m.author_id is distinct from auth.uid() and m.created_at > now() - interval '14 days'
  ) x
  left join public.channel_reads r on r.channel_id = x.channel_id and r.user_id = auth.uid()
  where x.kind is not null order by x.id desc limit 40
$$;

-- Everyone who may open a channel. Only the staff Edge Function can ask.
create or replace function public.channel_audience(channel uuid) returns setof uuid
language sql stable security definer set search_path = '' as $$
  select p.id from public.channels c cross join public.profiles p
  where c.id = channel and private.may_open(p.id, c.id, c.access, c.dm_a, c.dm_b)
$$;

revoke all on function public.set_member_place(uuid, text, text, text), public.set_timeout(uuid, integer), public.report(uuid, bigint, text),
  public.mark_read(uuid, bigint), public.unread(), public.inbox(), public.channel_audience(uuid) from public, anon, authenticated;
grant execute on function public.set_member_place(uuid, text, text, text), public.set_timeout(uuid, integer), public.report(uuid, bigint, text),
  public.mark_read(uuid, bigint), public.unread(), public.inbox() to authenticated;
grant execute on function public.channel_audience(uuid) to service_role;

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
alter table public.channel_members enable row level security;
alter table public.events enable row level security;
alter table public.event_going enable row level security;
alter table public.channel_reads enable row level security;
alter table public.reports enable row level security;
revoke all on public.channel_members, public.events, public.event_going, public.channel_reads, public.reports from public, anon, authenticated;
grant select on public.channel_members, public.events, public.event_going, public.channel_reads, public.reports to authenticated;
grant insert (channel_id, member_id), delete on public.channel_members to authenticated;
grant insert (title, details, starts_at, audience), delete on public.events to authenticated;
grant insert (event_id), delete on public.event_going to authenticated;
grant update (status), delete on public.reports to authenticated;

-- Start from nothing, then allow only what the portal needs. Logged-out visitors get nothing.
revoke all on public.profiles, public.channels, public.messages, public.reactions, public.tasks, public.announcements
  from public, anon, authenticated;
grant select on public.profiles, public.channels, public.messages, public.reactions, public.tasks, public.announcements to authenticated;
grant insert (message_id, emoji), delete on public.reactions to authenticated;
grant insert (title, details, project, status, assignee_id, due_on), update (title, details, project, status, assignee_id, due_on), delete
  on public.tasks to authenticated;
grant insert (body, audience), delete on public.announcements to authenticated;
grant update (display_name, avatar_path, hue, banner, status, bio, twitch) on public.profiles to authenticated;
grant insert (name, description, emoji, hue, kind, access, section, announce, max_people, position),
  update (name, description, emoji, hue, access, section, announce, max_people, position), delete on public.channels to authenticated;
grant insert (channel_id, body, media_path, media_type, media_width, media_height, media_wave, reply_to), update (body), delete on public.messages to authenticated;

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
  using ((select private.login_is_enough()) and private.may_open((select auth.uid()), id, access, dm_a, dm_b));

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
    author_id = (select auth.uid()) and (select private.may_talk())
    and channel_id in (select id from public.channels where not announce or (select private.is_admin()))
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
create policy "read tasks" on public.tasks for select to authenticated using ((select private.is_staff()));
drop policy if exists "add tasks" on public.tasks;
create policy "add tasks" on public.tasks for insert to authenticated
  with check (created_by = (select auth.uid()) and (select private.is_staff()));
drop policy if exists "change tasks" on public.tasks;
create policy "change tasks" on public.tasks for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
drop policy if exists "delete own tasks or as admin" on public.tasks;
create policy "delete own tasks or as admin" on public.tasks for delete to authenticated
  using ((created_by = (select auth.uid()) and (select private.is_staff())) or (select private.is_admin()));

drop policy if exists "read announcements" on public.announcements;
create policy "read announcements" on public.announcements for select to authenticated
  using ((select private.is_staff()) or (audience = 'everyone' and (select private.is_active())));
drop policy if exists "admins announce" on public.announcements;
create policy "admins announce" on public.announcements for insert to authenticated
  with check (author_id = (select auth.uid()) and (select private.is_admin()));
drop policy if exists "admins delete announcements" on public.announcements;
create policy "admins delete announcements" on public.announcements for delete to authenticated using ((select private.is_admin()));

drop policy if exists "see who is in a channel" on public.channel_members;
create policy "see who is in a channel" on public.channel_members for select to authenticated
  using (channel_id in (select id from public.channels));
drop policy if exists "admins let people in" on public.channel_members;
create policy "admins let people in" on public.channel_members for insert to authenticated
  with check ((select private.is_admin()) and channel_id in (select id from public.channels where dm_a is null));
drop policy if exists "admins take people out" on public.channel_members;
create policy "admins take people out" on public.channel_members for delete to authenticated using ((select private.is_admin()));

drop policy if exists "read events" on public.events;
create policy "read events" on public.events for select to authenticated
  using ((select private.is_staff()) or (audience = 'everyone' and (select private.is_active())));
drop policy if exists "staff add events" on public.events;
create policy "staff add events" on public.events for insert to authenticated
  with check (created_by = (select auth.uid()) and (select private.is_staff()));
drop policy if exists "delete own events or as admin" on public.events;
create policy "delete own events or as admin" on public.events for delete to authenticated
  using ((created_by = (select auth.uid()) and (select private.is_staff())) or (select private.is_admin()));
drop policy if exists "see who is going" on public.event_going;
create policy "see who is going" on public.event_going for select to authenticated using (event_id in (select id from public.events));
drop policy if exists "say you are going" on public.event_going;
create policy "say you are going" on public.event_going for insert to authenticated
  with check (user_id = (select auth.uid()) and event_id in (select id from public.events));
drop policy if exists "say you are not going" on public.event_going;
create policy "say you are not going" on public.event_going for delete to authenticated
  using (user_id = (select auth.uid()) and (select private.is_active()));

drop policy if exists "read own marks" on public.channel_reads;
create policy "read own marks" on public.channel_reads for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "admins read reports" on public.reports;
create policy "admins read reports" on public.reports for select to authenticated using ((select private.is_admin()));
drop policy if exists "admins close reports" on public.reports;
create policy "admins close reports" on public.reports for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
drop policy if exists "admins delete reports" on public.reports;
create policy "admins delete reports" on public.reports for delete to authenticated using ((select private.is_admin()));

-- ---------- Pictures and videos ----------------------------------------------

-- Private: files open only through short-lived links that members can request.
-- Real pictures, videos and voice messages only; SVG is left out because it can contain scripts.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('chat-media', 'chat-media', false, 52428800,
        array['image/jpeg', 'image/png', 'image/gif', 'image/webp', 'video/mp4', 'video/webm', 'video/quicktime', 'audio/mp4'])
on conflict (id) do update
  set public = excluded.public, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "staff view chat media" on storage.objects;
create policy "staff view chat media" on storage.objects for select to authenticated
  using (bucket_id = 'chat-media' and private.can_see_file(name));

drop policy if exists "staff upload to own folder" on storage.objects;
create policy "staff upload to own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-media' and split_part(name, '/', 1) = (select auth.uid())::text and (select private.is_active()) and (select private.may_write()));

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
  foreach t in array array['profiles', 'channels', 'messages', 'reactions', 'tasks', 'announcements', 'channel_members', 'events', 'event_going', 'reports', 'enquiries', 'site_state', 'admin_log'] loop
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
  with check ((extension = 'presence' or (select private.may_write())) and private.can_use_topic((select realtime.topic()), extension));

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

-- ---------- Lockdown and the admin log ---------------------------------------

-- What this login gets: 'ok', 'code' (give the code), 'locked' (reading only, for now) or 'waiting' (not approved).
create or replace function public.my_access() returns text
language sql stable security definer set search_path = '' as $$
  select case
    when not exists (select 1 from public.profiles where id = auth.uid() and active) then 'waiting'
    when private.login_is_enough() then case when private.may_write() then 'ok' else 'locked' end
    else 'code'
  end
$$;

create or replace function private.note(what text, about text, more text default '') returns void
language sql security definer set search_path = '' as $$
  insert into public.admin_log (actor_id, actor, action, target, detail)
  values (auth.uid(),
    case when auth.uid() is null then 'Supabase dashboard' else coalesce((select display_name from public.profiles where id = auth.uid()), 'Former member') end,
    what, coalesce(about, ''), coalesce(more, ''))
$$;

create or replace function public.set_lockdown(locked boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins can do this' using errcode = '42501'; end if;
  update public.site_state set locked_at = case when locked then now() end, locked_by = case when locked then auth.uid() end
  where (locked_at is not null) is distinct from locked;
  if found then perform private.note(case when locked then 'lockdown-on' else 'lockdown-off' end, ''); end if;
end
$$;

create or replace function private.on_write_locked() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  -- No user: the server function, the dashboard, or an account being made or deleted.
  if auth.uid() is not null and not private.may_write() then
    raise exception 'Lockdown' using errcode = 'PT423';
  end if;
  return null;
end
$$;

create or replace function private.log_profile() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'DELETE' then
    perform private.note('account-deleted', old.display_name);
    return null;
  end if;
  if new.active is distinct from old.active then
    perform private.note(case when new.active then 'access-given' else 'access-removed' end, new.display_name, new.role);
  end if;
  if new.role is distinct from old.role then perform private.note('role', new.display_name, old.role || ' → ' || new.role); end if;
  if new.muted_until is distinct from old.muted_until then
    perform private.note(case when new.muted_until is null then 'pause-ended' else 'paused' end, new.display_name,
      case when new.muted_until is null then '' else ceil(extract(epoch from new.muted_until - now()) / 60)::text || ' minutes' end);
  end if;
  if (new.tier, new.title, new.department) is distinct from (old.tier, old.title, old.department) then
    perform private.note('place', new.display_name, concat_ws(', ', new.tier, nullif(new.title, ''), nullif(new.department, '')));
  end if;
  return null;
end
$$;

create or replace function private.log_channel() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if coalesce(new.dm_a, old.dm_a) is not null then return null; end if; -- direct chats are nobody else's business
  if tg_op = 'INSERT' then perform private.note('channel-added', new.name, new.access);
  elsif tg_op = 'DELETE' then perform private.note('channel-deleted', old.name);
  elsif new.access is distinct from old.access then perform private.note('channel-access', new.name, old.access || ' → ' || new.access);
  elsif new is distinct from old then perform private.note('channel-changed', new.name, case when new.name <> old.name then 'was ' || old.name else '' end);
  end if;
  return null;
end
$$;

create or replace function private.log_guest() returns trigger
language plpgsql security definer set search_path = '' as $$
declare place text; who text;
begin
  select name into place from public.channels where id = coalesce(new.channel_id, old.channel_id);
  select display_name into who from public.profiles where id = coalesce(new.member_id, old.member_id);
  -- Nothing is found when the whole channel or account is being deleted, which has its own line.
  if place is not null and who is not null then
    perform private.note(case when tg_op = 'INSERT' then 'let-in' else 'taken-out' end, who, place);
  end if;
  return null;
end
$$;

-- An admin deleting someone else's message. What it said is not kept.
create or replace function private.log_message() returns trigger
language plpgsql security definer set search_path = '' as $$
declare place text;
begin
  if auth.uid() is null or auth.uid() is not distinct from old.author_id then return null; end if;
  select name into place from public.channels where id = old.channel_id;
  if place is not null then
    perform private.note('message-deleted', coalesce((select display_name from public.profiles where id = old.author_id), 'Former member'), place);
  end if;
  return null;
end
$$;

create or replace function private.log_simple() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'enquiries' then perform private.note('enquiry-deleted', ''); -- nothing about the visitor is kept
  elsif tg_table_name = 'news' then
    if tg_op = 'UPDATE' and new is not distinct from old then return null; end if;
    perform private.note(case tg_op when 'INSERT' then 'news-posted' when 'UPDATE' then 'news-changed' else 'news-deleted' end, coalesce(new.title, old.title));
  elsif tg_table_name = 'announcements' then
    perform private.note(case when tg_op = 'INSERT' then 'announced' else 'announcement-deleted' end, left(case when tg_op = 'INSERT' then new.body else old.body end, 80));
  elsif tg_op = 'DELETE' then perform private.note('report-deleted', coalesce((select display_name from public.profiles where id = old.member_id), 'Former member'), left(old.reason, 80));
  elsif new.status is distinct from old.status then
    perform private.note(case when new.status = 'closed' then 'report-closed' else 'report-reopened' end, coalesce((select display_name from public.profiles where id = new.member_id), 'Former member'), left(new.reason, 80));
  end if;
  return null;
end
$$;

do $$
declare t text;
begin
  -- Reports stay open to everyone, so people can still ask for help.
  foreach t in array array['profiles', 'channels', 'messages', 'reactions', 'tasks', 'announcements', 'channel_members', 'events', 'event_going'] loop
    execute format('drop trigger if exists a_lockdown on public.%I', t);
    execute format('create trigger a_lockdown before insert or update or delete on public.%I for each statement execute function private.on_write_locked()', t);
  end loop;
end
$$;
drop trigger if exists log_admin on public.profiles;
create trigger log_admin after update or delete on public.profiles for each row execute function private.log_profile();
drop trigger if exists log_admin on public.channels;
create trigger log_admin after insert or update or delete on public.channels for each row execute function private.log_channel();
drop trigger if exists log_admin on public.channel_members;
create trigger log_admin after insert or delete on public.channel_members for each row execute function private.log_guest();
drop trigger if exists log_admin on public.messages;
create trigger log_admin after delete on public.messages for each row execute function private.log_message();
drop trigger if exists log_admin on public.announcements;
create trigger log_admin after insert or delete on public.announcements for each row execute function private.log_simple();
drop trigger if exists log_admin on public.reports;
create trigger log_admin after update or delete on public.reports for each row execute function private.log_simple();

alter table public.site_state enable row level security;
alter table public.admin_log enable row level security;
revoke all on public.site_state, public.admin_log from public, anon, authenticated;
grant select on public.site_state, public.admin_log to authenticated;
drop policy if exists "members see a lockdown" on public.site_state;
create policy "members see a lockdown" on public.site_state for select to authenticated using ((select private.is_active()));
drop policy if exists "admins read the log" on public.admin_log;
create policy "admins read the log" on public.admin_log for select to authenticated using ((select private.is_admin()));

revoke all on function private.note(text, text, text), private.on_write_locked(), private.log_profile(), private.log_channel(),
  private.log_guest(), private.log_message(), private.log_simple() from public;
revoke all on function public.my_access(), public.set_lockdown(boolean) from public, anon;
grant execute on function public.my_access(), public.set_lockdown(boolean) to authenticated;

-- ---------- The ceremony: questions, votes, and a way in ---------------------

-- For joining SORA on Discord. Being accepted gives NO access to the portal: that is only ever given by an admin.
-- What people are asked, and how many yes votes let someone in. One row, changed through set_ceremony.
create table if not exists public.ceremony (
  only_one     boolean primary key default true check (only_one),
  questions    text[] not null,
  votes_needed integer not null default 3 check (votes_needed between 1 and 20)
);
insert into public.ceremony (questions) values (array[
  'What should we call you, and how did you find us?',
  'What do you bring to the group?',
  'What does trust mean to you?',
  'Who here can vouch for you, if anyone?'
]) on conflict do nothing;

-- One per person. The questions are copied along with the answers, so editing them later changes nothing here.
-- 'answering' means an admin gave them another try. "yes" is all an applicant learns about the voting.
create table if not exists public.applications (
  user_id    uuid primary key references public.profiles (id) on delete cascade,
  answers    jsonb not null default '[]',
  status     text not null default 'open' check (status in ('answering', 'open', 'accepted', 'declined')),
  yes        integer not null default 0,
  created_at timestamptz not null default now()
);
-- Where to send the invite, and when an admin did.
alter table public.applications add column if not exists discord text not null default '', add column if not exists invited_at timestamptz;
create table if not exists public.application_votes (
  user_id    uuid not null references public.applications (user_id) on delete cascade,
  voter_id   uuid not null references public.profiles (id) on delete cascade,
  in_favour  boolean not null,
  created_at timestamptz not null default now(),
  primary key (user_id, voter_id)
);

-- Someone who had access to the portal and lost it can't be voted into SORA: only an admin opens that door again.
create or replace function private.on_access_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.active then
    update public.applications set status = 'accepted' where user_id = new.id;
  else
    insert into public.applications (user_id, status) values (new.id, 'declined')
    on conflict (user_id) do update set status = 'declined', answers = '[]', invited_at = null;
  end if;
  return null;
end
$$;
drop trigger if exists on_access_changed on public.profiles;
create trigger on_access_changed after update of active on public.profiles
  for each row when (new.active is distinct from old.active) execute function private.on_access_changed();
-- The same for people removed before this existed: they left traces that someone still waiting can't have.
insert into public.applications (user_id, status)
select p.id, 'declined' from public.profiles p
where not p.active and (exists (select 1 from public.channel_reads r where r.user_id = p.id) or exists (select 1 from public.messages m where m.author_id = p.id))
on conflict (user_id) do nothing;

drop function if exists public.apply_to_join(text[]);
create or replace function public.apply_to_join(answers text[], discord_name text) returns void
language plpgsql security definer set search_path = '' as $$
declare asked text[]; said jsonb;
begin
  -- Also refuses a login that still owes its two-step code.
  if not private.login_is_enough() or not exists (
    select 1 from public.profiles where id = auth.uid() and not active and display_name !~ '^member-[0-9a-f]{8}$') then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if discord_name is null or discord_name !~ '^[a-z0-9_.]{2,32}$' then raise exception 'Not a Discord username' using errcode = '22023'; end if;
  select questions into asked from public.ceremony;
  if array_ndims(answers) is distinct from 1 or array_length(answers, 1) <> array_length(asked, 1)
     or exists (select 1 from unnest(answers) a where a is null or btrim(a) = '' or char_length(a) > 1000) then
    raise exception 'Answer every question' using errcode = '23514';
  end if;
  select jsonb_agg(jsonb_build_object('question', q, 'answer', btrim(a)) order by n) into said
  from unnest(asked, answers) with ordinality t (q, a, n);
  insert into public.applications as x (user_id, answers, discord) values (auth.uid(), said, discord_name)
  on conflict (user_id) do update set answers = excluded.answers, discord = excluded.discord, status = 'open', yes = 0, created_at = now() where x.status = 'answering';
  if not found then raise exception 'Already sent' using errcode = '42501'; end if;
end
$$;

-- True or false votes, null takes it back. Enough yes votes, and more yes than no, accepts the person into SORA.
create or replace function public.vote(applicant uuid, in_favour boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare yeses integer; noes integer; needed integer;
begin
  if not private.is_staff() then raise exception 'Only staff can vote' using errcode = '42501'; end if;
  -- One vote at a time per person, and never halfway through an admin changing who has access.
  lock table public.profiles in row exclusive mode;
  perform 1 from public.applications where user_id = applicant and status = 'open' for update;
  if not found then raise exception 'Not open for votes' using errcode = 'P0002'; end if;
  if vote.in_favour is null then
    delete from public.application_votes v where v.user_id = applicant and v.voter_id = auth.uid();
  else
    insert into public.application_votes (user_id, voter_id, in_favour) values (applicant, auth.uid(), vote.in_favour)
    on conflict (user_id, voter_id) do update set in_favour = excluded.in_favour, created_at = now();
  end if;
  -- Only people who may still vote count.
  select count(*) filter (where v.in_favour), count(*) filter (where not v.in_favour) into yeses, noes
  from public.application_votes v join public.profiles p on p.id = v.voter_id and p.active and p.role in ('admin', 'staff')
  where v.user_id = applicant;
  update public.applications set yes = yeses where user_id = applicant;
  select votes_needed into needed from public.ceremony;
  if yeses >= needed and yeses > noes then
    update public.applications set status = 'accepted' where user_id = applicant;
    perform private.note('voted-in', (select display_name from public.profiles where id = applicant), yeses || ' yes, ' || noes || ' no');
  end if;
end
$$;

-- Admins turn someone down, or let someone who was turned down or removed answer again.
create or replace function public.close_application(applicant uuid, try_again boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins can do this' using errcode = '42501'; end if;
  if exists (select 1 from public.profiles where id = applicant and active) then raise exception 'Already in' using errcode = '42501'; end if;
  if try_again then
    delete from public.application_votes v using public.applications a where a.user_id = applicant and v.user_id = applicant and a.status = 'declined';
    update public.applications set status = 'answering', yes = 0, invited_at = null where user_id = applicant and status = 'declined';
  else
    update public.applications set status = 'declined', invited_at = null where user_id = applicant and status <> 'declined';
  end if;
  if not found then raise exception 'Nothing to change' using errcode = 'P0002'; end if;
  perform private.note(case when try_again then 'try-again' else 'turned-down' end, (select display_name from public.profiles where id = applicant));
end
$$;

-- Admins accept someone without waiting for votes, and tick off the Discord invites they have sent.
create or replace function public.accept_application(applicant uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins can do this' using errcode = '42501'; end if;
  update public.applications set status = 'accepted' where user_id = applicant and status = 'open';
  if not found then raise exception 'Not open' using errcode = 'P0002'; end if;
  perform private.note('accepted', (select display_name from public.profiles where id = applicant));
end
$$;

create or replace function public.mark_invited(applicant uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins can do this' using errcode = '42501'; end if;
  update public.applications set invited_at = now() where user_id = applicant and status = 'accepted' and invited_at is null;
  if not found then raise exception 'Nothing to change' using errcode = 'P0002'; end if;
  perform private.note('invited', (select display_name from public.profiles where id = applicant));
end
$$;

create or replace function public.set_ceremony(new_questions text[], new_votes integer) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'Only admins can do this' using errcode = '42501'; end if;
  if array_ndims(new_questions) is distinct from 1 or array_length(new_questions, 1) > 8
     or exists (select 1 from unnest(new_questions) q where q is null or btrim(q) = '' or char_length(q) > 200) then
    raise exception 'Between 1 and 8 questions' using errcode = '23514';
  end if;
  update public.ceremony set questions = (select array_agg(btrim(q) order by n) from unnest(new_questions) with ordinality t (q, n)), votes_needed = new_votes;
  perform private.note('ceremony', '', new_votes || ' votes, ' || array_length(new_questions, 1) || ' questions');
end
$$;

do $$
declare t text;
begin
  foreach t in array array['ceremony', 'applications', 'application_votes'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from public, anon, authenticated', t);
    execute format('grant select on public.%I to authenticated', t);
    execute format('drop trigger if exists a_lockdown on public.%I', t);
    execute format('create trigger a_lockdown before insert or update or delete on public.%I for each statement execute function private.on_write_locked()', t);
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end
$$;
drop policy if exists "read the questions" on public.ceremony;
create policy "read the questions" on public.ceremony for select to authenticated using (true);
drop policy if exists "read own application or as staff" on public.applications;
create policy "read own application or as staff" on public.applications for select to authenticated
  using (user_id = (select auth.uid()) or (select private.is_staff()));
drop policy if exists "staff see the votes" on public.application_votes;
create policy "staff see the votes" on public.application_votes for select to authenticated using ((select private.is_staff()));

revoke all on function private.on_access_changed() from public;
revoke all on function public.apply_to_join(text[], text), public.accept_application(uuid), public.mark_invited(uuid), public.vote(uuid, boolean), public.close_application(uuid, boolean), public.set_ceremony(text[], integer) from public, anon;
grant execute on function public.apply_to_join(text[], text), public.accept_application(uuid), public.mark_invited(uuid), public.vote(uuid, boolean), public.close_application(uuid, boolean), public.set_ceremony(text[], integer) to authenticated;

-- ---------- Messages from the website's contact form -------------------------

-- Who wrote in the last hour, to stop floods. The address is scrambled with a secret that never leaves this table's schema.
create table if not exists private.enquiry_secret (only_one boolean primary key default true check (only_one), secret uuid not null default gen_random_uuid());
insert into private.enquiry_secret (only_one) values (true) on conflict do nothing;
create table if not exists private.enquiry_senders (sender text not null, sent_at timestamptz not null default now());

-- The only thing a visitor without an account can do here. Three an hour each, and thirty from everyone together.
create or replace function public.send_enquiry(from_name text, from_email text, about text, words text) returns void
language plpgsql security definer set search_path = '' as $$
declare
  headers json := nullif(current_setting('request.headers', true), '')::json;
  address text := coalesce(headers ->> 'cf-connecting-ip', headers ->> 'x-forwarded-for', '');
  who text;
begin
  perform pg_advisory_xact_lock(hashtext('enquiries')); -- one at a time, so the limits can't be raced
  select encode(sha256(convert_to(secret::text || address, 'UTF8')), 'hex') into who from private.enquiry_secret;
  delete from private.enquiry_senders where sent_at < now() - interval '1 hour';
  if (select count(*) from private.enquiry_senders) >= 30 or (select count(*) from private.enquiry_senders where sender = who) >= 3 then
    raise exception 'Too many messages' using errcode = 'PT429';
  end if;
  insert into public.enquiries (name, email, subject, message) values (btrim(from_name), btrim(from_email), btrim(about), btrim(words));
  insert into private.enquiry_senders (sender) values (who);
end
$$;

alter table public.enquiries enable row level security;
revoke all on public.enquiries from public, anon, authenticated;
revoke all on private.enquiry_secret, private.enquiry_senders from public, anon, authenticated;
grant select, update (status), delete on public.enquiries to authenticated;
drop policy if exists "admins read enquiries" on public.enquiries;
create policy "admins read enquiries" on public.enquiries for select to authenticated using ((select private.is_admin()));
drop policy if exists "admins close enquiries" on public.enquiries;
create policy "admins close enquiries" on public.enquiries for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
drop policy if exists "admins delete enquiries" on public.enquiries;
create policy "admins delete enquiries" on public.enquiries for delete to authenticated using ((select private.is_admin()));
drop trigger if exists log_admin on public.enquiries;
create trigger log_admin after delete on public.enquiries for each row execute function private.log_simple();
revoke all on function public.send_enquiry(text, text, text, text) from public;
grant execute on function public.send_enquiry(text, text, text, text) to anon, authenticated;

-- ---------- News on the public website ----------------------------------------

alter table public.news enable row level security;
revoke all on public.news from public, anon, authenticated;
grant select on public.news to anon, authenticated;
grant insert (title, body, venture), update (title, body, venture), delete on public.news to authenticated;
drop policy if exists "anyone reads news" on public.news;
create policy "anyone reads news" on public.news for select to anon, authenticated using (true);
drop policy if exists "admins post news" on public.news;
create policy "admins post news" on public.news for insert to authenticated with check ((select private.is_admin()));
drop policy if exists "admins change news" on public.news;
create policy "admins change news" on public.news for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));
drop policy if exists "admins delete news" on public.news;
create policy "admins delete news" on public.news for delete to authenticated using ((select private.is_admin()));
drop trigger if exists log_admin on public.news;
create trigger log_admin after insert or update or delete on public.news for each row execute function private.log_simple();

-- ---------- Starter channels (only when there are none) ----------------------

insert into public.channels (name, description, emoji, hue)
select v.name, v.description, v.emoji, v.hue
from (values
  ('general', 'Everything ROZE', '🌹', 325),
  ('tempo', 'TEMPO development', '📅', 265),
  ('matter', 'MATTER development', '🧪', 200),
  ('luav', 'LUAV development', '🛡️', 150)
) as v (name, description, emoji, hue)
where not exists (select 1 from public.channels where kind = 'text' and dm_a is null);

commit;

-- Make the API pick up the new tables straight away.
notify pgrst, 'reload schema';
