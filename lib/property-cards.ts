import type { Cat } from "@/lib/categories";
import type { Locations } from "@/lib/data";
import type { ListingCardData } from "@/lib/domain";
import { MAJOR, PROPERTY_CODE, categorySlug, place } from "@/lib/flame-property-draft";
import type { SearchFilters } from "@/lib/search";

/**
 * Mapiles properties from flameph.org inside our own search, categories and home pages (owner, 29 Dec 2026). Each property
 * is there once. When members added it to their own store, one of their listings stands for it, a different one each day,
 * so every seller gets a turn and buyers don't see the same home many times. Pure, so the tests run it directly.
 */
export type PoolItem = {
  card: ListingCardData; category_id: string; region: string; province: string | null; city: string; price: number | null; words: string;
  sellerType: string | null; verification: number; details: Record<string, unknown>;
};
/** A member's own listing that was made from a property. */
export type Copy = Omit<PoolItem, "words"> & { description: string; province_name: string };

/** Listings made from a property carry its link in their text. The database reads the others with this, so one property never fills a page. */
export const COPY_TEXT = "%www.flameph.org/real-estate-for-msmes/properties/RE-%";
export const NOT_A_COPY = `description.is.null,description.not.ilike.${COPY_TEXT.replaceAll("%", "*")}`;

const str = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const num = (v: unknown, max: number) => { const n = typeof v === "string" || typeof v === "number" ? Number(v) : NaN; return Number.isFinite(n) && n > 0 && n <= max ? n : undefined; };
const PHOTO = "https://www.flameph.org/_next/image?";
const PAGE = "https://www.flameph.org/real-estate-for-msmes/properties/";

// ---- Words ---------------------------------------------------------------------------------------------------------------

const plain = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Everyday words, English and Filipino, for what the lists call something else. */
const SAME: Record<string, string> = { rent: "lease", rental: "lease", rentals: "lease", paupahan: "lease", upa: "lease", bahay: "house", lupa: "lot", lote: "lot", land: "lot", condo: "condominium", condos: "condominium", home: "house", homes: "house", realty: "property", properties: "property", presale: "preselling", bodega: "warehouse", opisina: "office" };
const SKIP = new Set(["in", "at", "sa", "the", "a", "an", "and", "for", "near", "of", "ng", "na", "with", "to", "may"]);
export function searchWords(q: string): string[] {
  const w = plain(q).replace(/\bpre ?selling\b/g, "preselling").replace(/\b(\d+) ?(?:br|bedrooms?)\b/g, "$1br").replace(/\breal estate\b/g, "property").split(" ").filter((x) => x && !SKIP.has(x));
  return w.map((x) => SAME[x] ?? (x.length > 3 && x.endsWith("s") && !x.endsWith("ss") ? x.slice(0, -1) : x));
}
/** Every word must begin a word of the property: "lot" finds "Lot" but not "Pilot". */
export const hasWords = (words: string, q: string[]) => q.every((w) => ` ${words}`.includes(` ${w}`));

const about = (p: { title: string; kind?: string; offer?: unknown; bedrooms?: unknown; more: (string | null | undefined)[] }) =>
  plain([p.title, p.kind, "property for", p.offer === "lease" ? "lease" : p.offer === "presale" ? "sale preselling" : "sale", p.bedrooms ? `${p.bedrooms}br` : "", ...p.more].filter(Boolean).join(" "))
  + (/apartment|house|town ?house|condo/i.test(`${p.kind} ${p.title}`) ? " house" : "") + (/condo/i.test(`${p.kind} ${p.title}`) ? " condominium" : "");

// ---- The list from flameph.org ----------------------------------------------------------------------------------------------

/** Checks flameph.org's answer again and gives every property its category and place here. A property without a category is left out. */
export function poolItems(raw: unknown, categories: Cat[], locations: Locations): PoolItem[] {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (o.result !== "ok" || !Array.isArray(o.items)) return [];
  const seen = new Set<string>(), bySlug = new Map(categories.map((c) => [c.slug, c])), places = new Map<string, ReturnType<typeof place>>(), names = new Map(locations.cities.map((c) => [c.code, c.name]));
  return o.items.slice(0, 5000).flatMap((x): PoolItem[] => {
    const p = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const code = str(p.code, 12), title = str(p.title, 160), photo = str(p.photo, 900), offer = p.offer === "lease" ? "lease" : p.offer === "sale" ? (p.presell === true ? "presale" : "sale") : null;
    if (!PROPERTY_CODE.test(code) || !title || !offer || seen.has(code)) return [];
    const kind = str(p.kind, 60), province = str(p.province, 80), city = str(p.city, 80), at = `${province}|${city}`;
    const sub = categorySlug({ kind, title, propertyType: str(p.propertyType, 60), offer: offer === "lease" ? "lease" : "sale" });
    const cat = bySlug.get(`${MAJOR}--${sub}`) ?? bySlug.get(MAJOR);
    if (!cat) return [];
    seen.add(code);
    if (!places.has(at)) places.set(at, place({ province, city }, locations));
    const where = places.get(at)!, price = num(p.price, 5_000_000_000) ?? null;
    const details = Object.fromEntries(Object.entries({ offer, bedrooms: num(p.bedrooms, 100), bathrooms: num(p.bathrooms, 100), floor_area: num(p.floor, 10_000_000), lot_area: num(p.lot, 1_000_000_000) }).filter(([, v]) => v !== undefined));
    return [{
      category_id: cat.id, region: where.region_code, province: where.province_code, city: where.city_code, price, sellerType: null, verification: 0, details,
      words: about({ title, kind, offer, bedrooms: details.bedrooms, more: [code, province, city, str(p.area, 120), str(p.developer, 80)] }),
      card: {
        id: code, href: `${PAGE}${code}`, title, price_type: price ? "fixed" : "message", price_min: price, price_max: null, unit: offer === "lease" ? "month" : "property", moq: 1,
        stock_status: "in_stock", condition: "new", quantity_on_hand: null, created_at: str(p.at, 40), details, categories: { slug: cat.slug },
        stores: { id: "", slug: "", name: "Mapiles Realty Corporate H", seller_type: "real_estate_broker", verification_level: 0 },
        listing_images: photo.startsWith(PHOTO) ? [{ path: photo, position: 0 }] : [], psgc_cities: { name: names.get(where.city_code) ?? city },
      } as ListingCardData,
    }];
  });
}

/** The property a listing was made from: its text ends with that property's own link. */
export const codeIn = (description: string | null | undefined) => [...(description ?? "").matchAll(/www\.flameph\.org\/real-estate-for-msmes\/properties\/(RE-\d{4,6})(?!\d)/g)].at(-1)?.[1] ?? null;

/** One card for each property. `day` moves the turn on to the next seller. */
export function oncePerProperty(pool: PoolItem[], copies: Copy[], day: number): PoolItem[] {
  const by = new Map<string, Copy[]>();
  // A link that isn't quite right must not make a listing disappear: it then stands for itself.
  for (const c of copies) { const code = codeIn(c.description) ?? c.card.id; by.set(code, [...(by.get(code) ?? []), c]); }
  const own = (code: string): PoolItem | null => {
    const list = by.get(code);
    if (!list) return null;
    by.delete(code);
    const { description, province_name, ...c } = list[(day + (Number(code.slice(3)) || 0)) % list.length];
    return { ...c, words: `${about({ title: c.card.title, offer: c.details.offer, bedrooms: c.details.bedrooms, more: [code, province_name, c.card.psgc_cities?.name, c.card.stores.name, description.slice(0, 1500)] })}` };
  };
  const first = pool.map((p) => own(p.card.id) ?? p);
  return [...first, ...[...by.keys()].flatMap((code) => own(code) ?? [])];
}

// ---- Search -------------------------------------------------------------------------------------------------------------------

export function searchPool(pool: PoolItem[], f: SearchFilters, categoryIds: string[] | null): PoolItem[] {
  if (f.category && !categoryIds) return [];
  const q = searchWords(f.q), ids = categoryIds && new Set(categoryIds);
  if (f.q && !q.length) return [];
  const found = pool.filter((p) =>
    (!ids || ids.has(p.category_id)) && (!f.region || p.region === f.region) && (!f.province || p.province === f.province) && (!f.city || p.city === f.city)
    && (f.minPrice == null || (p.price != null && p.price >= f.minPrice)) && (f.maxPrice == null || (p.price != null && p.price <= f.maxPrice))
    && (!f.sellerType || p.sellerType === f.sellerType) && (!f.verifiedOnly || p.verification >= 2) && (!f.inStockOnly || p.card.stock_status !== "out_of_stock")
    && (!f.condition || (!p.card.href && p.card.condition === f.condition))
    && f.details.every((d) => (typeof d.value === "number" ? Number(p.details[d.key]) >= d.value : p.details[d.key] === d.value))
    && hasWords(p.words, q));
  if (f.sort === "new") return found;
  const way = f.sort === "price_asc" ? 1 : -1;
  return [...found].sort((a, b) => (a.price == null || b.price == null ? Number(a.price == null) - Number(b.price == null) : (a.price - b.price) * way));
}

/**
 * Newest first, with one property after every three other listings, until one of the two runs out: 900 homes must not push
 * the shops off the first pages, and people must still see that there are homes. Answers
 * which listing or property stands in each place of this page.
 */
export function mixPage(page: number, size: number, listings: number, properties: number): { kind: "listing" | "property"; at: number }[] {
  const blocks = Math.min(Math.floor(listings / 3), properties), out: { kind: "listing" | "property"; at: number }[] = [];
  for (let k = (page - 1) * size; k < Math.min(page * size, listings + properties); k++) {
    const r = k - blocks * 4;
    if (r < 0) out.push(k % 4 === 3 ? { kind: "property", at: Math.floor(k / 4) } : { kind: "listing", at: Math.floor(k / 4) * 3 + (k % 4) });
    else if (r < listings - blocks * 3) out.push({ kind: "listing", at: blocks * 3 + r });
    else out.push({ kind: "property", at: blocks + r - (listings - blocks * 3) });
  }
  return out;
}

/** By price: the cheapest (or dearest) of both lists together. Both are already in order. */
export function priceMerge(listings: ListingCardData[], properties: PoolItem[], up: boolean): ListingCardData[] {
  const out: ListingCardData[] = [], a = listings, b = properties.map((p) => p.card);
  const before = (x: ListingCardData, y: ListingCardData) => (y.price_min == null ? true : x.price_min == null ? false : up ? Number(x.price_min) <= Number(y.price_min) : Number(x.price_min) >= Number(y.price_min));
  for (let i = 0, j = 0; i < a.length || j < b.length;) out.push(j >= b.length || (i < a.length && before(a[i], b[j])) ? a[i++] : b[j++]);
  return out;
}
