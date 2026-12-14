-- MarketplacePH alone restores sellable stock. This migration only adds
-- release records and server-only functions; existing reservations are unchanged.
create table public.fulfillment_inventory_releases (
  reservation_id uuid primary key references public.fulfillment_reservations(id) on delete restrict,
  listing_id uuid not null references public.listings(id) on delete restrict,
  source_event_id text not null unique,
  reason text not null check (reason in ('released', 'expired')),
  quantity integer not null check (quantity > 0),
  new_qty integer not null check (new_qty >= 0),
  inventory_version bigint not null check (inventory_version > 0),
  created_at timestamptz not null default now()
);

alter table public.fulfillment_inventory_releases enable row level security;
revoke all on public.fulfillment_inventory_releases from public, anon, authenticated;
grant select, insert on public.fulfillment_inventory_releases to service_role;

create function public.release_fulfillment_inventory(
  target_reservation uuid, target_event_id text, target_reason text
) returns table(reservation_status text, inventory_version bigint, duplicate boolean)
language plpgsql security definer set search_path = public as $$
declare reservation public.fulfillment_reservations%rowtype;
        released public.fulfillment_inventory_releases%rowtype;
        stock public.listings%rowtype;
        version_after bigint;
        qty_after integer;
begin
  if char_length(target_event_id) not between 8 and 200
     or target_reason not in ('released', 'expired') then
    raise exception 'invalid_release_request';
  end if;
  select * into reservation from public.fulfillment_reservations
    where id = target_reservation for update;
  if not found then raise exception 'reservation_not_found'; end if;
  select * into released from public.fulfillment_inventory_releases
    where reservation_id = target_reservation;
  if found then
    return query select reservation.status, released.inventory_version, true;
    return;
  end if;
  if reservation.status <> 'accepted' or reservation.listing_id is null then
    raise exception 'reservation_state_conflict';
  end if;
  if target_reason = 'expired' and reservation.expires_at > now() then
    raise exception 'reservation_not_expired';
  end if;
  select * into stock from public.listings where id = reservation.listing_id for update;
  if not found or stock.quantity_on_hand is null then
    raise exception 'listing_stock_unavailable';
  end if;
  update public.listings set quantity_on_hand = quantity_on_hand + reservation.quantity
    where id = stock.id returning listings.quantity_on_hand, listings.inventory_version
    into qty_after, version_after;
  update public.fulfillment_reservations set status = target_reason, reason_code = target_reason,
    updated_at = now() where id = target_reservation;
  insert into public.fulfillment_inventory_releases(
    reservation_id, listing_id, source_event_id, reason, quantity, new_qty, inventory_version
  ) values (target_reservation, stock.id, target_event_id, target_reason,
    reservation.quantity, qty_after, version_after);
  insert into public.negosyodepot_integration_outbox(
    event_id, event_type, aggregate_id, aggregate_version, payload
  ) values (
    'reservation:' || target_reservation::text || ':' || target_reason,
    'marketplace.reservation.' || target_reason, target_reservation, version_after,
    jsonb_build_object('reservationId',target_reservation,'inventoryVersion',version_after,
      'responseCode',target_reason,'listingId',stock.id,'quantity',reservation.quantity)
  );
  return query select target_reason, version_after, false;
end;
$$;

revoke all on function public.release_fulfillment_inventory(uuid,text,text) from public, anon, authenticated;
grant execute on function public.release_fulfillment_inventory(uuid,text,text) to service_role;
