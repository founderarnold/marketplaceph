-- Undo 20261223000001_chat_block_and_retry.sql. Every message is kept; blocks are removed (blocked people can message again).
begin;
drop trigger if exists chat_block_guard_t on public.messages;
drop trigger if exists chat_block_guard_t on public.job_messages;
drop function if exists public.chat_block_guard();
drop function if exists public.is_blocked_between(uuid, uuid);
drop table if exists public.user_blocks;
drop index if exists public.messages_client;
drop index if exists public.job_messages_client;
alter table public.messages drop column if exists client_id;
alter table public.job_messages drop column if exists client_id;
commit;
