-- Undo 20261229000002_industry_details.sql. Lost: the industry of each store and the extra details people typed.
-- Titles, descriptions, prices and photos are kept. Roll back the app first (it reads these columns).
begin;
drop trigger if exists listings_guard on public.listings;
create or replace function public.listing_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare hit record; recent int;
begin
  select keyword, reason into hit from public.banned_keywords
   where lower(new.title || ' ' || coalesce(new.description, '')) like '%' || lower(keyword) || '%' limit 1;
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
create trigger listings_guard before insert or update of title, description on public.listings
  for each row execute function public.listing_guard();
alter table public.listings drop column if exists details;
drop index if exists public.stores_industry;
alter table public.stores drop column if exists details;
alter table public.stores drop column if exists industry;
-- The 12 added seller types can't be removed from the enum. Move any store that uses one to an original answer,
-- because the older app has no words for them.
update public.stores set seller_type = case seller_type::text
    when 'producer' then 'manufacturer' when 'maker' then 'manufacturer' when 'food_business' then 'retailer'
    else 'service_provider' end::public.seller_type
 where seller_type::text in ('producer','food_business','maker','professional','contractor','rental_business','property_owner',
   'real_estate_broker','real_estate_salesperson','property_developer','referral_partner','franchisor');
commit;
