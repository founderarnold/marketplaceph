-- Storefronts for every industry (owner, 29 Dec 2026), part 1 of 2: more answers to "What kind of seller are you?".
-- Kept in its own migration because a newly added enum value can't be used in the transaction that adds it.
-- Additive: the six existing answers and every existing store stay as they are.
-- Undo: Postgres can't remove an enum value. Unused values are harmless; see supabase/rollback/20261229000002_*.down.sql.
alter type public.seller_type add value if not exists 'producer';
alter type public.seller_type add value if not exists 'food_business';
alter type public.seller_type add value if not exists 'maker';
alter type public.seller_type add value if not exists 'professional';
alter type public.seller_type add value if not exists 'contractor';
alter type public.seller_type add value if not exists 'rental_business';
alter type public.seller_type add value if not exists 'property_owner';
alter type public.seller_type add value if not exists 'real_estate_broker';
alter type public.seller_type add value if not exists 'real_estate_salesperson';
alter type public.seller_type add value if not exists 'property_developer';
alter type public.seller_type add value if not exists 'referral_partner';
alter type public.seller_type add value if not exists 'franchisor';
