-- FLAME PH Chat, Phase 1 (owner said yes 23 Dec 2026): Block in chat, and safe retries.
--
-- 1. user_blocks: a person can block someone from inside a chat. While either one has blocked the other, neither can
--    send a new message to the other, in shop chats or job chats. Order and job update cards (system messages) still
--    arrive, so an open order is never stuck. Only the blocker can see or undo their own block; the blocked person is
--    not told.
-- 2. messages.client_id / job_messages.client_id: a random id the phone makes for each message. Sending the same id
--    again (a double tap, a retry after the signal dropped) is refused, so a retry never makes a second message.
-- Additive only. Undo: supabase/rollback/20261223000001_chat_block_and_retry.down.sql.

create table if not exists public.user_blocks (
  blocker_id uuid not null references public.profiles (id) on delete cascade,
  blocked_id uuid not null references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index if not exists user_blocks_blocked on public.user_blocks (blocked_id);
alter table public.user_blocks enable row level security;
revoke all on public.user_blocks from anon;
drop policy if exists user_blocks_own_read on public.user_blocks;
create policy user_blocks_own_read on public.user_blocks for select to authenticated using (blocker_id = auth.uid());
drop policy if exists user_blocks_own_add on public.user_blocks;
create policy user_blocks_own_add on public.user_blocks for insert to authenticated with check (blocker_id = auth.uid());
drop policy if exists user_blocks_own_remove on public.user_blocks;
create policy user_blocks_own_remove on public.user_blocks for delete to authenticated using (blocker_id = auth.uid());
grant select, insert, delete on public.user_blocks to authenticated;

create or replace function public.is_blocked_between(a uuid, b uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_blocks where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a));
$$;
revoke all on function public.is_blocked_between(uuid, uuid) from public, anon;
grant execute on function public.is_blocked_between(uuid, uuid) to authenticated;

-- Who is on the other side of a chat, for the person sending (shop chat: buyer <-> store owner; job chat: applicant <-> employer).
create or replace function public.chat_block_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare a uuid; b uuid;
begin
  if new.is_system then return new; end if;
  if tg_table_name = 'messages' then
    select cv.buyer_id, s.owner_id into a, b from public.conversations cv join public.stores s on s.id = cv.store_id where cv.id = new.conversation_id;
  else
    select t.applicant_id, t.employer_id into a, b from public.job_threads t where t.id = new.thread_id;
  end if;
  if a is not null and b is not null and public.is_blocked_between(a, b) then
    raise exception 'You can''t send messages in this chat.' using errcode = 'P0001', hint = 'blocked';
  end if;
  return new;
end $$;
drop trigger if exists chat_block_guard_t on public.messages;
create trigger chat_block_guard_t before insert on public.messages for each row execute function public.chat_block_guard();
drop trigger if exists chat_block_guard_t on public.job_messages;
create trigger chat_block_guard_t before insert on public.job_messages for each row execute function public.chat_block_guard();

alter table public.messages add column if not exists client_id uuid;
create unique index if not exists messages_client on public.messages (sender_id, client_id) where client_id is not null;
alter table public.job_messages add column if not exists client_id uuid;
create unique index if not exists job_messages_client on public.job_messages (sender_id, client_id) where client_id is not null;
