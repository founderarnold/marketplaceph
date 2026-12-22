-- Local-only checks for 20261224000001_chat_comforts.sql (run on a throwaway copy; everything is rolled back).
\set ON_ERROR_STOP 1
begin;
create or replace function pg_temp.ok(cond boolean, what text) returns void language plpgsql as $$
begin if not coalesce(cond, false) then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create or replace function pg_temp.fails(stmt text) returns boolean language plpgsql as $$
begin execute stmt; return false; exception when others then return true; end $$;
create or replace function pg_temp.as_user(u text) returns void language sql as $$ select set_config('request.jwt.claim.sub', u, true); $$;
-- B = buyer, S = seller (store owner), C = someone else.
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000b2','b2@x.test'),('00000000-0000-4000-8000-0000000000a2','s2@x.test'),('00000000-0000-4000-8000-0000000000c2','c2@x.test');
insert into public.stores (id, owner_id, slug, name, seller_type) values ('10000000-0000-4000-8000-0000000000a2','00000000-0000-4000-8000-0000000000a2','t-store-2','T Store 2',(enum_range(null::public.seller_type))[1]);
insert into public.conversations (id, buyer_id, store_id) values ('20000000-0000-4000-8000-0000000000a2','00000000-0000-4000-8000-0000000000b2','10000000-0000-4000-8000-0000000000a2');
insert into public.stores (id, owner_id, slug, name, seller_type) values ('10000000-0000-4000-8000-0000000000c2','00000000-0000-4000-8000-0000000000c2','t-store-3','C Store',(enum_range(null::public.seller_type))[1]);
insert into public.conversations (id, buyer_id, store_id) values ('20000000-0000-4000-8000-0000000000c2','00000000-0000-4000-8000-0000000000b2','10000000-0000-4000-8000-0000000000c2');
insert into storage.objects (bucket_id, name, owner_id, metadata) values
 ('chat-images', '00000000-0000-4000-8000-0000000000b2/p1.jpg', '00000000-0000-4000-8000-0000000000b2', '{"size": 1000}'),
 ('chat-images', '00000000-0000-4000-8000-0000000000a2/v1.webm', '00000000-0000-4000-8000-0000000000a2', '{"size": 1000}');

set local role authenticated;
select pg_temp.as_user('00000000-0000-4000-8000-0000000000a2');
insert into public.messages (id, conversation_id, sender_id, body) values ('30000000-0000-4000-8000-0000000000a1','20000000-0000-4000-8000-0000000000a2','00000000-0000-4000-8000-0000000000a2','Mango jam is ₱180 per jar');
select pg_temp.as_user('00000000-0000-4000-8000-0000000000b2');
insert into public.messages (conversation_id, sender_id, body, reply_to) values ('20000000-0000-4000-8000-0000000000a2','00000000-0000-4000-8000-0000000000b2','Can you deliver?','30000000-0000-4000-8000-0000000000a1');
select pg_temp.ok((select count(*) from public.messages where reply_to = '30000000-0000-4000-8000-0000000000a1') = 1, 'reply saved');
select pg_temp.ok(pg_temp.fails($$insert into public.messages (conversation_id, sender_id, body, reply_to) values ('20000000-0000-4000-8000-0000000000c2','00000000-0000-4000-8000-0000000000b2','x','30000000-0000-4000-8000-0000000000a1')$$), 'reply to another chat refused');
-- Photos: own upload only, once.
insert into public.messages (id, conversation_id, sender_id, body, image_path) values ('30000000-0000-4000-8000-0000000000b1','20000000-0000-4000-8000-0000000000a2','00000000-0000-4000-8000-0000000000b2','📷 Photo','00000000-0000-4000-8000-0000000000b2/p1.jpg');
select pg_temp.ok((select attachment_kind from public.messages where id = '30000000-0000-4000-8000-0000000000b1') = 'image', 'photo sent');
select pg_temp.ok(pg_temp.fails($$insert into public.messages (conversation_id, sender_id, body, image_path) values ('20000000-0000-4000-8000-0000000000c2','00000000-0000-4000-8000-0000000000b2','again','00000000-0000-4000-8000-0000000000b2/p1.jpg')$$), 'one file, one message (no copying into another chat)');
select pg_temp.ok(pg_temp.fails($$insert into public.messages (conversation_id, sender_id, body, image_path) values ('20000000-0000-4000-8000-0000000000a2','00000000-0000-4000-8000-0000000000b2','x','00000000-0000-4000-8000-0000000000a2/v1.webm')$$), 'cannot send someone else''s upload');
select pg_temp.ok(pg_temp.fails($$insert into public.messages (conversation_id, sender_id, body, image_path) values ('20000000-0000-4000-8000-0000000000a2','00000000-0000-4000-8000-0000000000b2','x','00000000-0000-4000-8000-0000000000b2/missing.jpg')$$), 'file must be stored');
select pg_temp.as_user('00000000-0000-4000-8000-0000000000a2');
select pg_temp.ok((select count(*) from storage.objects where name = '00000000-0000-4000-8000-0000000000b2/p1.jpg') = 1, 'seller can open the buyer''s photo');
select pg_temp.as_user('00000000-0000-4000-8000-0000000000c2');
select pg_temp.ok((select count(*) from storage.objects where bucket_id = 'chat-images') = 0, 'someone else sees no chat files');

-- Reactions.
select pg_temp.as_user('00000000-0000-4000-8000-0000000000b2');
select public.react_chat_message('30000000-0000-4000-8000-0000000000a1', '👍');
select public.react_chat_message('30000000-0000-4000-8000-0000000000a1', '❤️');
select pg_temp.ok((select count(*) from public.chat_reactions) = 1, 'one reaction per person');
select pg_temp.ok(pg_temp.fails($$select public.react_chat_message('30000000-0000-4000-8000-0000000000a1', '💩')$$), 'emoji outside the list refused');
select pg_temp.as_user('00000000-0000-4000-8000-0000000000c2');
select pg_temp.ok(pg_temp.fails($$select public.react_chat_message('30000000-0000-4000-8000-0000000000a1', '👍')$$), 'outsider cannot react');
select pg_temp.ok((select count(*) from public.chat_reactions) = 0, 'outsider sees no reactions');

-- Edit and remove.
select pg_temp.as_user('00000000-0000-4000-8000-0000000000b2');
select pg_temp.ok(pg_temp.fails($$select public.edit_chat_message('30000000-0000-4000-8000-0000000000a1', 'hacked')$$), 'cannot edit the other person''s message');
select pg_temp.ok(pg_temp.fails($$update public.messages set body = 'x' where id = '30000000-0000-4000-8000-0000000000a1'$$) or (select body from public.messages where id = '30000000-0000-4000-8000-0000000000a1') <> 'x', 'no direct changes to messages');
select pg_temp.as_user('00000000-0000-4000-8000-0000000000a2');
select public.edit_chat_message('30000000-0000-4000-8000-0000000000a1', 'Mango jam is ₱175 per jar');
select pg_temp.ok((select edited_at is not null from public.messages where id = '30000000-0000-4000-8000-0000000000a1'), 'edited');
select pg_temp.ok((select count(*) from public.search_my_chats('₱175')) = 1, 'search finds the new price');
select pg_temp.as_user('00000000-0000-4000-8000-0000000000c2');
select pg_temp.ok((select count(*) from public.search_my_chats('Mango')) = 0, 'outsider finds nothing');
select pg_temp.as_user('00000000-0000-4000-8000-0000000000b2');
select public.remove_chat_message('30000000-0000-4000-8000-0000000000b1');
select pg_temp.ok((select image_path is null and removed_at is not null from public.messages where id = '30000000-0000-4000-8000-0000000000b1'), 'photo message removed');
select pg_temp.as_user('00000000-0000-4000-8000-0000000000a2');
select pg_temp.ok((select count(*) from storage.objects where name = '00000000-0000-4000-8000-0000000000b2/p1.jpg') = 0, 'removed photo can no longer be opened');
reset role;
insert into public.reports (reporter_id, target_type, target_id, reason) values ('00000000-0000-4000-8000-0000000000b2', 'message', '30000000-0000-4000-8000-0000000000a1', 'scam');
set local role authenticated;
select pg_temp.as_user('00000000-0000-4000-8000-0000000000a2');
select pg_temp.ok(pg_temp.fails($$select public.remove_chat_message('30000000-0000-4000-8000-0000000000a1')$$), 'cannot remove a reported message');
reset role;
set local role anon;
select pg_temp.ok(pg_temp.fails($$select * from public.search_my_chats('Mango')$$), 'visitors cannot search');
reset role;
select 'ALL CHAT COMFORTS CHECKS PASSED' as result;
rollback;
