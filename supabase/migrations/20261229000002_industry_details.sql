-- Storefronts for every industry (owner, 29 Dec 2026), part 2 of 2.
--
-- Additive. Nothing is deleted or renamed; every existing store and listing keeps working with empty details.
--   1. stores.industry: the store's main line of business (the slug of a major category). Empty on old stores.
--   2. stores.details / listings.details: the facts buyers look for in that industry (floor area, mileage, allergens,
--      minimum guests, franchise fee...). Which facts exist, and their labels, live in lib/industries.ts. PUBLIC, like
--      the rest of the store and listing, so nothing private belongs here.
--   3. The banned-items check also reads the words typed in listings.details.
-- No new table, so no new RLS policy: the existing owner-only write rules of stores and listings cover the new columns.
-- Undo: supabase/rollback/20261229000002_industry_details.down.sql.

begin;

alter table public.stores add column if not exists industry text references public.categories (slug) on update cascade on delete set null;
alter table public.stores add column if not exists details jsonb not null default '{}'::jsonb;
alter table public.listings add column if not exists details jsonb not null default '{}'::jsonb;

alter table public.stores drop constraint if exists stores_details_ok;
alter table public.stores add constraint stores_details_ok check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 8000);
alter table public.listings drop constraint if exists listings_details_ok;
alter table public.listings add constraint listings_details_ok check (jsonb_typeof(details) = 'object' and octet_length(details::text) <= 12000);

create index if not exists stores_industry on public.stores (industry) where industry is not null;

-- Same rules as before (core schema); the only change is that the words in details are checked too.
create or replace function public.listing_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare hit record; recent int; extra text;
begin
  select string_agg(value, ' ') into extra from jsonb_each_text(new.details);
  select keyword, reason into hit from public.banned_keywords
   where lower(new.title || ' ' || coalesce(new.description, '') || ' ' || coalesce(extra, '')) like '%' || lower(keyword) || '%' limit 1;
  if found then
    raise exception 'This item cannot be listed (%): %', hit.keyword, hit.reason using errcode = 'P0001';
  end if;
  if tg_op = 'INSERT' and auth.uid() is not null then
    select count(*) into recent from public.listings l join public.stores s on s.id = l.store_id
     where s.owner_id = auth.uid() and l.created_at > now() - interval '1 day';
    if recent >= 100 then raise exception 'Daily listing limit reached' using errcode = 'P0001'; end if;
  end if;
  return new;
end $$;
drop trigger if exists listings_guard on public.listings;
create trigger listings_guard before insert or update of title, description, details on public.listings
  for each row execute function public.listing_guard();

commit;

-- Checks after applying (expected value at the end):
--   select count(*) from information_schema.columns where table_schema = 'public'
--     and (table_name, column_name) in (('stores','industry'),('stores','details'),('listings','details'));   -- 3
--   select count(*) from public.listings where details <> '{}'::jsonb;                                        -- 0
--   select count(*) from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'seller_type';     -- 18
--   select count(*) from pg_constraint where conname in ('stores_details_ok','listings_details_ok');          -- 2
