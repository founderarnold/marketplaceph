-- MarketplacePH remains authoritative for catalog publication, price, and sellable inventory.

alter table public.listings add column catalog_version bigint not null default 1 check (catalog_version > 0);
alter table public.listings add column price_version bigint not null default 1 check (price_version > 0);
alter table public.listings add column inventory_version bigint not null default 1 check (inventory_version > 0);

create table public.fulfillment_reservations (
  id uuid primary key,
  listing_id uuid references public.listings(id) on delete restrict,
  quantity integer not null check (quantity > 0),
  expected_inventory_version bigint not null check (expected_inventory_version > 0),
  accepted_inventory_version bigint,
  status text not null check (status in ('accepted','rejected','released','expired')),
  reason_code text not null,
  source_event_id text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Separate pilot ledger keeps the existing inventory-adjustment constraint and history untouched.
create table public.fulfillment_inventory_adjustments (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid not null references public.fulfillment_reservations(id) on delete restrict,
  listing_id uuid not null references public.listings(id) on delete restrict,
  delta integer not null check (delta < 0),
  new_qty integer not null check (new_qty >= 0),
  created_at timestamptz not null default now(),
  unique (reservation_id)
);

create table public.negosyodepot_integration_inbox (
  source_event_id text primary key,
  event_type text not null,
  payload_sha256 text not null check (payload_sha256 ~ '^[0-9a-f]{64}$'),
  status text not null check (status in ('processing','succeeded','failed')),
  last_error_code text,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);

create table public.negosyodepot_integration_outbox (
  id uuid primary key default gen_random_uuid(),
  event_id text not null unique,
  event_type text not null,
  aggregate_id uuid not null,
  aggregate_version bigint not null check (aggregate_version > 0),
  payload jsonb not null default '{}'::jsonb,
  status text not null default 'pending' check (status in ('pending','processing','failed','succeeded','dead_letter')),
  attempt_count integer not null default 0 check (attempt_count >= 0),
  next_attempt_at timestamptz not null default now(),
  last_error_code text,
  created_at timestamptz not null default now(),
  processed_at timestamptz
);

alter table public.fulfillment_reservations enable row level security;
alter table public.fulfillment_inventory_adjustments enable row level security;
alter table public.negosyodepot_integration_inbox enable row level security;
alter table public.negosyodepot_integration_outbox enable row level security;
revoke all on public.fulfillment_reservations from public, anon, authenticated;
revoke all on public.fulfillment_inventory_adjustments from public, anon, authenticated;
revoke all on public.negosyodepot_integration_inbox from public, anon, authenticated;
revoke all on public.negosyodepot_integration_outbox from public, anon, authenticated;
grant select, insert, update, delete on public.fulfillment_reservations to service_role;
grant select, insert, update, delete on public.fulfillment_inventory_adjustments to service_role;
grant select, insert, update, delete on public.negosyodepot_integration_inbox to service_role;
grant select, insert, update, delete on public.negosyodepot_integration_outbox to service_role;
create index negosyodepot_outbox_dispatch_idx on public.negosyodepot_integration_outbox(status,next_attempt_at,created_at);

create or replace function public.bump_fulfillment_versions() returns trigger
language plpgsql as $$
begin
  if row(new.title,new.description,new.status,new.kind,new.stock_status,new.store_id)
     is distinct from row(old.title,old.description,old.status,old.kind,old.stock_status,old.store_id) then
    new.catalog_version := old.catalog_version + 1;
  end if;
  if row(new.price_type,new.price_min,new.price_max) is distinct from row(old.price_type,old.price_min,old.price_max) then
    new.price_version := old.price_version + 1;
    new.catalog_version := greatest(new.catalog_version, old.catalog_version + 1);
  end if;
  if row(new.quantity_on_hand,new.stock_status) is distinct from row(old.quantity_on_hand,old.stock_status) then
    new.inventory_version := old.inventory_version + 1;
    new.catalog_version := greatest(new.catalog_version, old.catalog_version + 1);
  end if;
  return new;
end;
$$;

create trigger listings_fulfillment_versions before update on public.listings
for each row execute function public.bump_fulfillment_versions();

create or replace function public.enqueue_listing_snapshot() returns trigger
language plpgsql security definer set search_path = public as $$
declare event_key text;
begin
  event_key := 'catalog:' || new.id::text || ':' || new.catalog_version::text;
  insert into public.negosyodepot_integration_outbox(event_id,event_type,aggregate_id,aggregate_version,payload)
  values(event_key,'marketplace.catalog.upserted',new.id,new.catalog_version,jsonb_build_object(
    'sourceListingId',new.id,'sourceSkuId',new.id,'storeId',new.store_id,'title',new.title,
    'description',coalesce(new.description,''),'publicationState',case when new.status='active' then 'published' else 'unpublished' end,
    'priceMinor',case when new.price_min is null then null else round(new.price_min*100)::bigint end,
    'priceVersion',new.price_version,'inventoryVersion',new.inventory_version,
    'approvedPublic',new.status='active','sourceUpdatedAt',new.updated_at
  )) on conflict(event_id) do nothing;
  return new;
end;
$$;

create trigger listings_fulfillment_outbox after insert or update of title,description,status,kind,stock_status,quantity_on_hand,price_type,price_min,price_max,catalog_version on public.listings
for each row execute function public.enqueue_listing_snapshot();

create or replace function public.enqueue_listing_image_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare target uuid;
begin
  if tg_op = 'DELETE' then target := old.listing_id; else target := new.listing_id; end if;
  update public.listings set catalog_version=catalog_version+1, updated_at=now() where id=target;
  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;
create trigger listing_images_fulfillment_outbox after insert or update or delete on public.listing_images
for each row execute function public.enqueue_listing_image_change();

create or replace function public.reserve_fulfillment_inventory(
  target_reservation uuid, target_listing uuid, target_quantity integer,
  target_expected_version bigint, target_event_id text, target_expires_at timestamptz
) returns table(reservation_status text, reason_code text, inventory_version bigint)
language plpgsql security definer set search_path = public as $$
declare item public.listings%rowtype; existing public.fulfillment_reservations%rowtype; decision text; reason text; version_after bigint;
begin
  select * into existing from public.fulfillment_reservations where id=target_reservation;
  if found then return query select existing.status,existing.reason_code,coalesce(existing.accepted_inventory_version,existing.expected_inventory_version); return; end if;
  if target_quantity < 1 or char_length(target_event_id) not between 8 and 200 or target_expires_at <= now() then raise exception 'invalid_reservation_request'; end if;
  select * into item from public.listings where id=target_listing for update;
  if not found then decision:='rejected'; reason:='listing_not_found'; version_after:=greatest(target_expected_version,1);
  elsif item.status<>'active' or item.kind<>'product' then decision:='rejected'; reason:='listing_unavailable'; version_after:=item.inventory_version;
  elsif item.inventory_version<>target_expected_version then decision:='rejected'; reason:='inventory_version_conflict'; version_after:=item.inventory_version;
  elsif item.quantity_on_hand is null or item.quantity_on_hand<target_quantity then decision:='rejected'; reason:='insufficient_available_quantity'; version_after:=item.inventory_version;
  else
    update public.listings set quantity_on_hand=quantity_on_hand-target_quantity where id=item.id returning listings.inventory_version into version_after;
    decision:='accepted'; reason:='reserved';
  end if;
  insert into public.fulfillment_reservations(id,listing_id,quantity,expected_inventory_version,accepted_inventory_version,status,reason_code,source_event_id,expires_at)
  values(target_reservation,case when item.id is null then null else target_listing end,target_quantity,target_expected_version,case when decision='accepted' then version_after end,decision,reason,target_event_id,target_expires_at);
  if decision = 'accepted' then
    insert into public.fulfillment_inventory_adjustments(reservation_id,listing_id,delta,new_qty)
    values(target_reservation,item.id,-target_quantity,item.quantity_on_hand-target_quantity);
  end if;
  insert into public.negosyodepot_integration_outbox(event_id,event_type,aggregate_id,aggregate_version,payload)
  values('reservation:'||target_reservation::text||':'||decision, 'marketplace.reservation.'||decision, target_reservation, version_after,
    jsonb_build_object('reservationId',target_reservation,'inventoryVersion',version_after,'responseCode',reason,'listingId',target_listing,'quantity',target_quantity))
  on conflict(event_id) do nothing;
  return query select decision,reason,version_after;
end;
$$;

revoke all on function public.reserve_fulfillment_inventory(uuid,uuid,integer,bigint,text,timestamptz) from public,anon,authenticated;
grant execute on function public.reserve_fulfillment_inventory(uuid,uuid,integer,bigint,text,timestamptz) to service_role;
