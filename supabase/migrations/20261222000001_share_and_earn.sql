-- Share and earn (FLAME PH 0063; owner approved 22 Dec 2026). Additive only: one new table, three functions.
-- A FLAME PH member shares an offer; the buyer arrives here with ?fse=<code> (kept 30 days in an httpOnly cookie,
-- see proxy.ts). When the buyer places an order the code is attached to it (attach_share_link). When the order is
-- completed, MarketplacePH tells FLAME PH, which reserves the sharer's points for 14 days, our dispute window
-- (open_dispute allows 14 days after confirmed_at). If the order is later disputed or cancelled, MarketplacePH tells
-- FLAME PH to take them back (a disputed order forfeits the reward even if the seller wins). FLAME PH applies every
-- other rule (verified buyer, not the sharer, not the business, once per order). No money moves; points only.
-- Separate from the cash affiliate program (affiliate_links / affiliate_commissions), which is unchanged.

create table if not exists public.share_order_links (
  order_id uuid primary key references public.orders (id) on delete cascade,
  link text not null check (link ~ '^[A-Za-z0-9]{10}$'),
  buyer_id uuid not null,
  created_at timestamptz not null default now(),
  sale_sent_at timestamptz,          -- FLAME PH gave a final answer to the sale
  sale_result text,                  -- FLAME PH's answer (added, duplicate, unverified, ...) or 'failed'
  void_sent_at timestamptz,          -- FLAME PH gave a final answer to the take-back
  void_result text,
  tries int not null default 0       -- failed sends; gives up after 10
);
create index if not exists share_order_links_open on public.share_order_links (created_at) where void_sent_at is null;
alter table public.share_order_links enable row level security;
-- No policies: browsers never read or write this table. Only the functions below and the service role do.
revoke all on public.share_order_links from anon, authenticated;
grant select, insert, update, delete on public.share_order_links to service_role;

-- The buyer, right after place_order: remembers which share link brought them. First link wins; silent no-op otherwise.
create or replace function public.attach_share_link(p_order uuid, p_link text) returns boolean
language plpgsql security definer set search_path = public as $$
declare uid uuid := auth.uid();
begin
  if uid is null or p_link is null or p_link !~ '^[A-Za-z0-9]{10}$' then return false; end if;
  if not exists (select 1 from public.orders where id = p_order and buyer_id = uid and is_full_flow and status = 'requested') then
    return false;
  end if;
  insert into public.share_order_links (order_id, link, buyer_id) values (p_order, p_link, uid) on conflict do nothing;
  return found;
end $$;

-- What to send FLAME PH now (service role): a sale for each completed order not yet answered, and a take-back for each
-- order whose sale was sent and is now disputed or cancelled. Oldest first, at most 50.
create or replace function public.share_sales_due()
returns table (order_id uuid, link text, buyer_id uuid, kind text, completed_at timestamptz)
language sql stable security definer set search_path = public as $$
  (select s.order_id, s.link, s.buyer_id, 'sale'::text, coalesce(o.confirmed_at, now())
     from public.share_order_links s join public.orders o on o.id = s.order_id
    where s.sale_sent_at is null and s.tries < 10 and o.status = 'completed'
  union all
   select s.order_id, s.link, s.buyer_id, 'void'::text, null::timestamptz
     from public.share_order_links s join public.orders o on o.id = s.order_id
    where s.sale_result = 'added' and s.void_sent_at is null and s.tries < 10 and o.status in ('disputed', 'cancelled'))
  order by 5 nulls first
  limit 50
$$;

-- Records FLAME PH's answer (service role). A final answer closes that step; a failure counts a try.
create or replace function public.share_sale_sent(p_order uuid, p_kind text, p_result text, p_final boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not p_final then
    update public.share_order_links set tries = tries + 1 where order_id = p_order;
  elsif p_kind = 'void' then
    update public.share_order_links set void_sent_at = now(), void_result = left(p_result, 40), tries = 0 where order_id = p_order;
  else
    update public.share_order_links set sale_sent_at = now(), sale_result = left(p_result, 40), tries = 0 where order_id = p_order;
  end if;
end $$;

revoke all on function public.attach_share_link(uuid, text) from public, anon;
grant execute on function public.attach_share_link(uuid, text) to authenticated;
revoke all on function public.share_sales_due() from public, anon, authenticated;
grant execute on function public.share_sales_due() to service_role;
revoke all on function public.share_sale_sent(uuid, text, text, boolean) from public, anon, authenticated;
grant execute on function public.share_sale_sent(uuid, text, text, boolean) to service_role;

-- Undo: supabase/rollback/20261222000001_share_and_earn.down.sql
