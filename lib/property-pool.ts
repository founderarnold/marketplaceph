import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { getCategories, getLocations } from "@/lib/data";
import { LISTING_CARD_SELECT, type ListingCardData } from "@/lib/domain";
import { hubCall, ssoEnabled } from "@/lib/flame-sso";
import { COPY_TEXT, NOT_A_COPY, mixPage, oncePerProperty, poolItems, priceMerge, searchPool, type Copy, type PoolItem } from "@/lib/property-cards";
import { applyFilters, PAGE_SIZE, type SearchFilters } from "@/lib/search";
import { createPublicClient, type createClient } from "@/lib/supabase/server";

type List = { items: PoolItem[]; note: string };
/** Every live property of flameph.org. Kept 5 to 10 minutes. A failed call throws, so it is never kept as "no properties". */
async function loadAll(): Promise<List> {
  "use cache";
  cacheTag("mapiles-all");
  const [res, categories, locations] = await Promise.all([hubCall<{ result?: string; note?: unknown }>("/api/ecosystem/property-feed", "property-feed", { all: true }, 5000), getCategories(), getLocations()]);
  if (!res) throw new Error("flameph.org did not answer");
  if (res.result !== "ok") { cacheLife({ stale: 30, revalidate: 30, expire: 60 }); return { items: [], note: "" }; }
  cacheLife({ stale: 60, revalidate: 300, expire: 600 });
  return { items: poolItems(res, categories, locations), note: typeof res.note === "string" ? res.note.trim().slice(0, 1500) : "" };
}
let last: List = { items: [], note: "" }, restUntil = 0;
/** Search never waits twice for a site that is down: the last list stays, and it is asked again after a minute. */
async function shared(): Promise<List> {
  if (!ssoEnabled() || Date.now() < restUntil) return last;
  try { last = await loadAll(); } catch { restUntil = Date.now() + 60_000; }
  return last;
}

/** Members' own listings that were made from a property. */
async function loadCopies(): Promise<Copy[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("listings");
  type Row = ListingCardData & { description: string; category_id: string; region_code: string | null; province_code: string | null; city_code: string | null; psgc_provinces: { name: string } | null };
  const rows: Row[] = [];
  for (let from = 0; from < 20_000; from += 1000) {
    const { data } = await createPublicClient().from("listings").select(`${LISTING_CARD_SELECT}, description, category_id, region_code, province_code, city_code, psgc_provinces ( name )`)
      .eq("status", "active").ilike("description", COPY_TEXT).order("created_at").order("id").range(from, from + 999).overrideTypes<Row[], { merge: false }>();
    rows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  return rows.map(({ description, category_id, region_code, province_code, city_code, psgc_provinces, ...card }) => ({
    card, description, category_id, region: region_code ?? "", province: province_code, city: city_code ?? "", province_name: psgc_provinces?.name ?? "",
    price: card.price_min == null ? null : Number(card.price_min), sellerType: card.stores.seller_type, verification: card.stores.verification_level, details: (card.details ?? {}) as Record<string, unknown>,
  }));
}

/** Every property once: a member's own listing of it when there is one, else the one on flameph.org. */
export async function propertyPool(): Promise<List> {
  const [{ items, note }, copies] = await Promise.all([shared(), loadCopies().catch(() => [])]);
  return { items: oncePerProperty(items, copies, Math.floor((Date.now() + 8 * 3600e3) / 864e5)), note };
}

/** A few homes for the home pages: other ones every day, spread over the whole list. */
export async function someHomes(n: number): Promise<{ items: ListingCardData[]; total: number }> {
  const pool = (await propertyPool()).items.filter((p) => p.card.listing_images.length), step = Math.max(1, Math.floor(pool.length / n)), day = Math.floor((Date.now() + 8 * 3600e3) / 864e5);
  return { items: pool.slice(0, step * n).filter((_, i) => i % step === day % step).slice(0, n).map((p) => p.card), total: pool.length };
}

type Supabase = Awaited<ReturnType<typeof createClient>>;
/** One page of search: the listings of this site and the properties, together, in the chosen order. */
export async function searchEverything(supabase: Supabase, f: SearchFilters, categoryIds: string[] | null): Promise<{ items: ListingCardData[]; total: number; properties: number; note: string }> {
  const base = (head: boolean) => supabase.from("listings").select(LISTING_CARD_SELECT, { count: "exact", head }).eq("status", "active").or(NOT_A_COPY);
  const [{ items, note }, { count }] = await Promise.all([propertyPool(), applyFilters(base(true), f, categoryIds, [0, 0])]);
  const pool = searchPool(items, f, categoryIds), listings = count ?? 0, end = f.page * PAGE_SIZE;
  const read = async (from: number, to: number) => {
    const rows: ListingCardData[] = [];
    for (let at = from; at <= to; at += 1000) {
      const { data } = await applyFilters(base(false), f, categoryIds, [at, Math.min(to, at + 999)]).overrideTypes<ListingCardData[], { merge: false }>();
      rows.push(...(data ?? []));
      if (!data?.length) break;
    }
    return rows;
  };
  const total = listings + pool.length, answer = { total, properties: pool.length, note };
  if (f.sort !== "new") return { ...answer, items: priceMerge(await read(0, Math.min(listings, end) - 1), pool.slice(0, end), f.sort === "price_asc").slice(end - PAGE_SIZE, end) };
  const places = mixPage(f.page, PAGE_SIZE, listings, pool.length), at = places.filter((p) => p.kind === "listing").map((p) => p.at);
  const rows = at.length ? await read(at[0], at.at(-1)!) : [];
  return { ...answer, items: places.flatMap((p) => (p.kind === "listing" ? rows[p.at - at[0]] ?? [] : pool[p.at].card)) };
}
