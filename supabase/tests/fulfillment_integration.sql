begin;
select plan(1);

do $$ begin
  if has_table_privilege('authenticated','public.fulfillment_reservations','SELECT')
     or has_table_privilege('authenticated','public.fulfillment_inventory_adjustments','SELECT')
     or has_table_privilege('authenticated','public.fulfillment_inventory_releases','SELECT')
     or has_table_privilege('authenticated','public.negosyodepot_integration_inbox','SELECT')
     or has_table_privilege('authenticated','public.negosyodepot_integration_outbox','SELECT') then
    raise exception 'browser role can inspect private integration state';
  end if;
  if has_function_privilege('authenticated','public.reserve_fulfillment_inventory(uuid,uuid,integer,bigint,text,timestamptz)','EXECUTE') then
    raise exception 'browser role can reserve authoritative inventory';
  end if;
  if has_function_privilege('authenticated','public.release_fulfillment_inventory(uuid,text,text)','EXECUTE') then
    raise exception 'browser role can restore authoritative inventory';
  end if;
  if has_function_privilege('authenticated','public.claim_negosyodepot_inbox_retry(text,text)','EXECUTE') then
    raise exception 'browser role can reclaim integration events';
  end if;
end $$;

insert into auth.users(id,email) values
  ('a1111111-1111-4111-8111-111111111111','fulfillment-owner@example.invalid');
insert into public.stores(id,owner_id,slug,name,seller_type) values
  ('a2111111-1111-4111-8111-111111111111','a1111111-1111-4111-8111-111111111111','synthetic-fulfillment','Synthetic Fulfillment','manufacturer');
insert into public.listings(id,store_id,kind,title,price_type,price_min,stock_status,quantity_on_hand,status) values
  ('a3111111-1111-4111-8111-111111111111','a2111111-1111-4111-8111-111111111111','product','Synthetic Inventory Item','fixed',125.00,'in_stock',5,'active');

do $$ declare first_result record; replay_result record; rejected_result record; missing_result record;
  release_result record; release_replay record; second_result record; expiry_result record; begin
  select * into first_result from public.reserve_fulfillment_inventory(
    'a4111111-1111-4111-8111-111111111111','a3111111-1111-4111-8111-111111111111',4,1,
    'negosyo-reservation-0001',now()+interval '10 minutes');
  if first_result.reservation_status <> 'accepted' or first_result.reason_code <> 'reserved' then
    raise exception 'valid reservation was not accepted';
  end if;

  select * into replay_result from public.reserve_fulfillment_inventory(
    'a4111111-1111-4111-8111-111111111111','a3111111-1111-4111-8111-111111111111',4,1,
    'negosyo-reservation-0001',now()+interval '10 minutes');
  if replay_result.reservation_status <> 'accepted' then
    raise exception 'reservation replay was not idempotent';
  end if;

  select * into rejected_result from public.reserve_fulfillment_inventory(
    'a5111111-1111-4111-8111-111111111111','a3111111-1111-4111-8111-111111111111',2,2,
    'negosyo-reservation-0002',now()+interval '10 minutes');
  if rejected_result.reservation_status <> 'rejected'
     or rejected_result.reason_code <> 'insufficient_available_quantity' then
    raise exception 'competing reservation was not rejected';
  end if;

  select * into missing_result from public.reserve_fulfillment_inventory(
    'a6111111-1111-4111-8111-111111111111','a7111111-1111-4111-8111-111111111111',1,1,
    'negosyo-reservation-0003',now()+interval '10 minutes');
  if missing_result.reservation_status <> 'rejected' or missing_result.reason_code <> 'listing_not_found' then
    raise exception 'missing listing was not rejected cleanly';
  end if;

  if (select quantity_on_hand from public.listings where id='a3111111-1111-4111-8111-111111111111') <> 1 then
    raise exception 'authoritative quantity was oversold or decremented twice';
  end if;
  if (select count(*) from public.fulfillment_inventory_adjustments where listing_id='a3111111-1111-4111-8111-111111111111') <> 1 then
    raise exception 'fulfillment inventory adjustment was not exactly once';
  end if;
  if (select count(*) from public.inventory_adjustments where listing_id='a3111111-1111-4111-8111-111111111111') <> 0 then
    raise exception 'existing inventory adjustment ledger was changed';
  end if;
  if (select count(*) from public.negosyodepot_integration_outbox where event_type like 'marketplace.reservation.%') <> 3 then
    raise exception 'reservation decisions were not queued exactly once';
  end if;

  select * into release_result from public.release_fulfillment_inventory(
    'a4111111-1111-4111-8111-111111111111','negosyo-release-0001','released');
  select * into release_replay from public.release_fulfillment_inventory(
    'a4111111-1111-4111-8111-111111111111','negosyo-release-0001','released');
  if release_result.reservation_status <> 'released' or release_result.duplicate
     or not release_replay.duplicate or
     (select quantity_on_hand from public.listings where id='a3111111-1111-4111-8111-111111111111') <> 5 then
    raise exception 'release failed to restore stock exactly once';
  end if;

  select * into second_result from public.reserve_fulfillment_inventory(
    'a8111111-1111-4111-8111-111111111111','a3111111-1111-4111-8111-111111111111',2,
    release_result.inventory_version,'negosyo-reservation-0004',now()+interval '10 minutes');
  if second_result.reservation_status <> 'accepted' then raise exception 'second reservation was not accepted'; end if;
  update public.fulfillment_reservations set expires_at=now()-interval '1 second'
    where id='a8111111-1111-4111-8111-111111111111';
  select * into expiry_result from public.release_fulfillment_inventory(
    'a8111111-1111-4111-8111-111111111111','negosyo-expiry-0001','expired');
  if expiry_result.reservation_status <> 'expired' or
     (select quantity_on_hand from public.listings where id='a3111111-1111-4111-8111-111111111111') <> 5 or
     (select count(*) from public.fulfillment_inventory_releases) <> 2 or
     (select count(*) from public.negosyodepot_integration_outbox where event_type in
       ('marketplace.reservation.released','marketplace.reservation.expired')) <> 2 then
    raise exception 'expiry failed to restore stock and queue one decision';
  end if;
end $$;

do $$ declare claim text; next_claim text; begin
  insert into public.negosyodepot_integration_inbox(source_event_id,event_type,payload_sha256,status,received_at)
    values ('synthetic-stale-event','fulfillment.reservation.release_requested',repeat('a',64),
      'processing',now()-interval '6 minutes');
  claim := public.claim_negosyodepot_inbox_retry('synthetic-stale-event',repeat('a',64));
  if claim not like 'claimed:%' then raise exception 'stale event was not reclaimed'; end if;
  next_claim := public.claim_negosyodepot_inbox_retry('synthetic-stale-event',repeat('a',64));
  if next_claim <> 'busy' then raise exception 'active lease was reclaimed'; end if;
  if public.claim_negosyodepot_inbox_retry('synthetic-stale-event',repeat('b',64)) <> 'conflict' then
    raise exception 'event payload conflict was accepted';
  end if;
  update public.negosyodepot_integration_inbox set status='succeeded'
    where source_event_id='synthetic-stale-event';
  if public.claim_negosyodepot_inbox_retry('synthetic-stale-event',repeat('a',64)) <> 'duplicate' then
    raise exception 'completed event was reprocessed';
  end if;
end $$;

select pass('fulfillment integration protects private state and prevents oversell');
select * from finish();
rollback;
