-- Undo 20261224000001_chat_comforts.sql. Text messages are kept; removed messages stay "Message removed".
-- Lost: replies (links only), reactions, edit marks, and the file types other than photos. Roll back the app first.
begin;
drop function if exists public.search_my_chats(text, int);
drop function if exists public.react_chat_message(uuid, text);
drop table if exists public.chat_reactions;
drop function if exists public.remove_chat_message(uuid);
drop function if exists public.edit_chat_message(uuid, text);
drop trigger if exists message_comforts_guard_t on public.messages;
drop function if exists public.message_comforts_guard();
-- The read rule for chat photos as the core schema had it.
drop policy if exists "chat participants read chat images" on storage.objects;
create policy "chat participants read chat images" on storage.objects for select to authenticated
  using (bucket_id = 'chat-images' and (
    (storage.foldername(name))[1] = auth.uid()::text
    or exists (select 1 from public.messages m where m.image_path = name and public.is_conversation_participant(m.conversation_id))
  ));
drop index if exists public.messages_reply;
drop index if exists public.messages_image_path;
alter table public.messages drop constraint if exists messages_attachment_ok;
alter table public.messages drop column if exists reply_to, drop column if exists edited_at, drop column if exists removed_at,
  drop column if exists attachment_kind, drop column if exists attachment_name, drop column if exists attachment_seconds;
update storage.buckets set file_size_limit = 2097152, allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'] where id = 'chat-images';
commit;
