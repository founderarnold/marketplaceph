-- Undo Share and earn on MarketplacePH (20261222000001). Removes the order-to-share-link records; orders are untouched.
-- Take a copy first if you may want the records back: create table backup_share_order_links as table public.share_order_links;
drop function if exists public.share_sale_sent(uuid, text, text, boolean);
drop function if exists public.share_sales_due();
drop function if exists public.attach_share_link(uuid, text);
drop table if exists public.share_order_links;
