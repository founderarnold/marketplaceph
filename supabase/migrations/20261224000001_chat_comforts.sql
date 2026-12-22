-- FLAME PH Chat, Phase 3 on MarketplacePH (owner: "ready for next phase?", 22 Dec 2026): everyday chat comforts in
-- shop chats (buyer <-> seller). Same as flameph.org (FLAME PH 0068), adjusted to this site's tables.
--
-- Additive. Nothing is deleted or renamed; every new column is empty on old messages.
--   1. chat-images (already PRIVATE): now up to 10 MB, and PDFs and voice notes as well as photos.
--      Fix: a message could point at any file path, so someone could show themselves another person's chat photo.
--      Now a message may only point at the sender's own stored upload, used once.
--      A file can't be opened once its message is removed.
--   2. messages: reply_to, edited_at, removed_at, attachment_kind ('image' | 'pdf' | 'voice'), attachment_name,
--      attachment_seconds. The file path stays in image_path.
--   3. edit_chat_message (sender, 15 minutes) and remove_chat_message (sender; not while a report on it is open).
--   4. chat_reactions: one reaction per person per message, from a short list.
--   5. search_my_chats(q): finds words, names or prices in the person's own shop chats.
-- Job chats (job_messages) are unchanged.
-- Undo: supabase/rollback/20261224000001_chat_comforts.down.sql. Local checks: supabase/tests/chat_comforts.sql.

begin;

update storage.buckets set file_size_limit = 10485760,
  allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif', 'application/pdf',
                             'audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/aac']
 where id = 'chat-images';

alter table public.messages add column if not exists reply_to uuid references public.messages (id) on delete set null;
alter table public.messages add column if not exists edited_at timestamptz;
alter table public.messages add column if not exists removed_at timestamptz;
alter table public.messages add column if not exists attachment_kind text;
alter table public.messages add column if not exists attachment_name text;
alter table public.messages add column if not exists attachment_seconds int;
do $$ begin
  if not exists (select 1 from pg_constraint where conname = 'messages_attachment_ok') then
    alter table public.messages add constraint messages_attachment_ok check (
      (attachment_kind is null or attachment_kind in ('image', 'pdf', 'voice'))
      and (attachment_name is null or char_length(attachment_name) between 1 and 120)
      and (attachment_seconds is null or attachment_seconds between 0 and 300)) not valid;
  end if;
end $$;
create index if not exists messages_reply on public.messages (reply_to) where reply_to is not null;
create index if not exists messages_image_path on public.messages (image_path) where image_path is not null;

-- Checks on every new message a person sends (system cards skip them).
create or replace function public.message_comforts_guard() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.is_system then return new; end if;
  new.edited_at := null;
  new.removed_at := null;
  if new.reply_to is not null and not exists (select 1 from public.messages r where r.id = new.reply_to and r.conversation_id = new.conversation_id) then
    raise exception 'That message is not in this chat.' using errcode = 'P0001', hint = 'not_found';
  end if;
  if new.image_path is not null then
    if split_part(new.image_path, '/', 1) <> new.sender_id::text
       or not exists (select 1 from storage.objects o where o.bucket_id = 'chat-images' and o.name = new.image_path and o.owner_id = new.sender_id::text)
       or exists (select 1 from public.messages m where m.image_path = new.image_path) then
      raise exception 'That file didn''t upload. Please attach it again.' using errcode = 'P0001', hint = 'attachment_missing';
    end if;
    new.attachment_kind := coalesce(new.attachment_kind, 'image');
  else
    new.attachment_kind := null; new.attachment_name := null; new.attachment_seconds := null;
  end if;
  return new;
end $$;
drop trigger if exists message_comforts_guard_t on public.messages;
create trigger message_comforts_guard_t before insert on public.messages for each row execute function public.message_comforts_guard();

drop policy if exists "chat participants read chat images" on storage.objects;
create policy "chat participants read chat images" on storage.objects for select to authenticated
  using (bucket_id = 'chat-images' and (
    ((storage.foldername(name))[1] = auth.uid()::text
      and not exists (select 1 from public.messages m where m.image_path = storage.objects.name and m.removed_at is not null))
    or exists (select 1 from public.messages m where m.image_path = storage.objects.name and m.removed_at is null
               and m.sender_id::text = (storage.foldername(storage.objects.name))[1]
               and public.is_conversation_participant(m.conversation_id))
  ));

create or replace function public.edit_chat_message(p_message uuid, p_body text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m public.messages; b text := btrim(coalesce(p_body, ''));
begin
  if me is null then raise exception 'Please sign in.' using errcode = 'P0001', hint = 'not_signed_in'; end if;
  select * into m from public.messages where id = p_message;
  if m.id is null or m.sender_id <> me or m.is_system or m.removed_at is not null then raise exception 'Message not found.' using errcode = 'P0001', hint = 'not_found'; end if;
  if m.created_at < now() - interval '15 minutes' then raise exception 'Messages can be edited for 15 minutes after sending.' using errcode = 'P0001', hint = 'edit_too_late'; end if;
  if char_length(b) not between 1 and 2000 then raise exception 'Please write a message first.' using errcode = 'P0001', hint = 'empty'; end if;
  update public.messages set body = b, edited_at = now() where id = p_message;
end $$;
revoke all on function public.edit_chat_message(uuid, text) from public, anon;
grant execute on function public.edit_chat_message(uuid, text) to authenticated;

create or replace function public.remove_chat_message(p_message uuid) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m public.messages;
begin
  if me is null then raise exception 'Please sign in.' using errcode = 'P0001', hint = 'not_signed_in'; end if;
  select * into m from public.messages where id = p_message;
  if m.id is null or m.sender_id <> me or m.is_system then raise exception 'Message not found.' using errcode = 'P0001', hint = 'not_found'; end if;
  if m.removed_at is not null then return; end if;
  if exists (select 1 from public.reports r where r.target_type = 'message' and r.target_id = m.id
             and r.status::text in ('open', 'reviewing', 'awaiting_response', 'under_review')) then
    raise exception 'This message was reported, so it stays while it is checked.' using errcode = 'P0001', hint = 'under_review';
  end if;
  update public.messages set body = 'Message removed', image_path = null, attachment_kind = null, attachment_name = null,
    attachment_seconds = null, removed_at = now(), edited_at = null where id = p_message;
  delete from public.chat_reactions where message_id = p_message;
end $$;

create table if not exists public.chat_reactions (
  message_id uuid not null references public.messages (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  conversation_id uuid not null references public.conversations (id) on delete cascade,
  emoji text not null check (emoji in ('👍', '❤️', '😂', '😮', '😢', '🙏', '🔥')),
  created_at timestamptz not null default now(),
  primary key (message_id, user_id)
);
create index if not exists chat_reactions_conv on public.chat_reactions (conversation_id);
alter table public.chat_reactions enable row level security;
revoke all on public.chat_reactions from anon, authenticated;
grant select on public.chat_reactions to authenticated;
drop policy if exists chat_reactions_read on public.chat_reactions;
create policy chat_reactions_read on public.chat_reactions for select to authenticated using (public.is_conversation_participant(conversation_id));
revoke all on function public.remove_chat_message(uuid) from public, anon;
grant execute on function public.remove_chat_message(uuid) to authenticated;

create or replace function public.react_chat_message(p_message uuid, p_emoji text) returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m public.messages;
begin
  if me is null then raise exception 'Please sign in.' using errcode = 'P0001', hint = 'not_signed_in'; end if;
  select * into m from public.messages where id = p_message;
  if m.id is null or not public.is_conversation_participant(m.conversation_id) then raise exception 'Message not found.' using errcode = 'P0001', hint = 'not_found'; end if;
  if p_emoji is null then delete from public.chat_reactions where message_id = p_message and user_id = me; return; end if;
  if m.removed_at is not null or m.is_system then raise exception 'Message not found.' using errcode = 'P0001', hint = 'not_found'; end if;
  insert into public.chat_reactions (message_id, user_id, conversation_id, emoji) values (p_message, me, m.conversation_id, p_emoji)
    on conflict (message_id, user_id) do update set emoji = excluded.emoji, created_at = now();
end $$;
revoke all on function public.react_chat_message(uuid, text) from public, anon;
grant execute on function public.react_chat_message(uuid, text) to authenticated;

create or replace function public.search_my_chats(p_q text, p_limit int default 30)
returns table (message_id uuid, conversation_id uuid, sender_id uuid, body text, created_at timestamptz)
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); q text := btrim(coalesce(p_q, ''));
begin
  if me is null or char_length(q) < 2 then return; end if;
  q := left(q, 80);
  return query
    select m.id, m.conversation_id, m.sender_id, left(m.body, 300), m.created_at
    from public.conversations c
    join public.stores s on s.id = c.store_id
    join public.messages m on m.conversation_id = c.id
    where (c.buyer_id = me or s.owner_id = me)
      and m.removed_at is null and not m.is_system and m.body is not null
      and m.body ilike '%' || replace(replace(replace(q, '\', '\\'), '%', '\%'), '_', '\_') || '%'
    order by m.created_at desc
    limit least(greatest(coalesce(p_limit, 30), 1), 50);
end $$;
revoke all on function public.search_my_chats(text, int) from public, anon;
grant execute on function public.search_my_chats(text, int) to authenticated;

commit;

-- Checks after applying (expected value at the end):
--   select file_size_limit from storage.buckets where id = 'chat-images';                                       -- 10485760
--   select count(*) from information_schema.columns where table_name = 'messages' and column_name in
--     ('reply_to','edited_at','removed_at','attachment_kind','attachment_name','attachment_seconds');           -- 6
--   select relrowsecurity from pg_class where oid = 'public.chat_reactions'::regclass;                          -- true
--   select has_function_privilege('anon', 'public.search_my_chats(text, int)', 'execute');                       -- false
