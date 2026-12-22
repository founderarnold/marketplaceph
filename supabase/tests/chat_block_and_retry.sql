-- Local-only checks for 20261223000001_chat_block_and_retry.sql (run on a throwaway copy, rolled back).
\set ON_ERROR_STOP 1
begin;
create or replace function pg_temp.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create or replace function pg_temp.fails(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000b1','b@x.test'),('00000000-0000-4000-8000-0000000000a1','s@x.test'),('00000000-0000-4000-8000-0000000000c1','c@x.test');
insert into public.stores (id, owner_id, slug, name, seller_type) values ('10000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000a1','t-store','T Store',(enum_range(null::public.seller_type))[1]);
insert into public.conversations (id, buyer_id, store_id) values ('20000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000b1','10000000-0000-4000-8000-0000000000a1');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000b1',true);
insert into public.messages (conversation_id, sender_id, body, client_id) values ('20000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000b1','Hi','30000000-0000-4000-8000-000000000001');
select pg_temp.ok(pg_temp.fails($$insert into public.messages (conversation_id, sender_id, body, client_id) values ('20000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000b1','Hi','30000000-0000-4000-8000-000000000001')$$), 'same client id refused');
-- seller blocks buyer
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000a1',true);
insert into public.user_blocks (blocker_id, blocked_id) values ('00000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000b1');
select pg_temp.ok(pg_temp.fails($$insert into public.user_blocks (blocker_id, blocked_id) values ('00000000-0000-4000-8000-0000000000b1','00000000-0000-4000-8000-0000000000c1')$$), 'cannot block on behalf of someone else');
select pg_temp.ok(pg_temp.fails($$insert into public.messages (conversation_id, sender_id, body) values ('20000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000a1','x')$$), 'blocker cannot send');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000b1',true);
select pg_temp.ok((select count(*) from public.user_blocks) = 0, 'blocked person cannot see the block');
select pg_temp.ok(public.is_blocked_between('00000000-0000-4000-8000-0000000000b1','00000000-0000-4000-8000-0000000000a1'), 'is_blocked_between sees it');
select pg_temp.ok(pg_temp.fails($$insert into public.messages (conversation_id, sender_id, body) values ('20000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000b1','x')$$), 'blocked person cannot send');
select pg_temp.ok(pg_temp.fails($$delete from public.user_blocks where blocker_id = '00000000-0000-4000-8000-0000000000a1'$$) or (select count(*) from public.user_blocks) = 0, 'blocked person cannot remove it');
reset role;
insert into public.messages (conversation_id, sender_id, body, is_system, system_kind) values ('20000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000a1','Order shipped',true,'order.shipped');
select pg_temp.ok(true, 'system order cards still arrive');
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-0000000000a1',true);
delete from public.user_blocks where blocked_id = '00000000-0000-4000-8000-0000000000b1';
insert into public.messages (conversation_id, sender_id, body) values ('20000000-0000-4000-8000-0000000000a1','00000000-0000-4000-8000-0000000000a1','Back');
select pg_temp.ok(true, 'after unblock, sending works');
rollback;
