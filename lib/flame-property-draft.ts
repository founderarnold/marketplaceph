import type { Cat } from "@/lib/categories";
import type { Locations } from "@/lib/data";

/**
 * "Add to my MarketplacePH storefront" (owner, 28 and 29 Dec 2026): turns a Mapiles property from flameph.org, and what
 * flameph.org has on file about the seller, into a finished listing and store, so nobody types anything twice. The seller
 * can change everything afterwards. Pure, so the tests run it directly.
 */
export type FlameProperty = {
  code: string; title: string; propertyType: string; kind: string; presell: boolean; offer: "lease" | "sale"; price: number | null;
  province: string; city: string; description: string; photoUrls: string[]; url: string;
};

export const PROPERTY_CODE = /^RE-\d{4,6}$/;
/**
 * Photos are shown from flameph.org's own small copies, so nothing is uploaded twice: only of Mapiles' photo folders and of
 * flameph.org's folder for property photos. Nothing else is accepted.
 */
const PHOTO_COPY = /^https:\/\/www\.flameph\.org\/_next\/image\?url=https%3A%2F%2F(?:(?:mapiles\.ai|mapilesai\.b-cdn\.net)%2Fuploads%2Fphotos%2F[A-Za-z0-9_-][A-Za-z0-9_.-]*|ltkvrqaihkmpsdmcwhtg\.supabase\.co%2Fstorage%2Fv1%2Fobject%2Fpublic%2Fmedia%2Fproperty-photos%2F[A-Za-z0-9_-]+)\.(?:jpe?g|jfif|png|webp|avif)&w=1024&q=75$/i;
const PHOTO_FILE = /^https:\/\/ltkvrqaihkmpsdmcwhtg\.supabase\.co\/storage\/v1\/object\/public\/media\/property-photos\/[A-Za-z0-9_-]+\.(jpg|webp|png)$/;
export const isFlamePhoto = (x: unknown): x is string => typeof x === "string" && x.length <= 300 && (PHOTO_COPY.test(x) || PHOTO_FILE.test(x));
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Checks every field of flameph.org's answer again here; null when it can't be used. */
export function cleanFlameProperty(raw: unknown): FlameProperty | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const code = str(p.code, 12), title = str(p.title, 120);
  if (!PROPERTY_CODE.test(code) || title.length < 3 || (p.offer !== "lease" && p.offer !== "sale")) return null;
  return {
    code, title, offer: p.offer, propertyType: str(p.propertyType, 60), kind: str(p.kind, 60), presell: p.presell === true && p.offer === "sale",
    price: typeof p.price === "number" && p.price > 0 && p.price <= 5_000_000_000 ? p.price : null,
    province: str(p.province, 80), city: str(p.city, 80), description: str(p.description, 5000),
    photoUrls: Array.isArray(p.photoUrls) ? p.photoUrls.filter(isFlamePhoto).slice(0, 8) : [],
    url: `https://www.flameph.org/real-estate-for-msmes/properties/${code}`,
  };
}

export const MAJOR = "real-estate-commercial";
export const isRealEstate = (slug: string | null | undefined) => slug === MAJOR || !!slug?.startsWith(`${MAJOR}--`);

export function categorySlug(p: Pick<FlameProperty, "kind" | "offer" | "propertyType" | "title">): string {
  const kind = { "House and lot": "house-and-lot", Townhouse: "house-and-lot", Condominium: "condominiums", Lot: "residential-lots" }[p.kind];
  if (kind && p.offer === "sale" && p.propertyType === "Residential property") return kind;
  const lot = /\blots?\b/i.test(p.title) && !/house|home|townhouse|unit/i.test(p.title);
  switch (p.propertyType) {
    case "Residential property": return /condo|studio/i.test(p.title) ? "condominiums" : lot ? "residential-lots" : p.offer === "lease" ? "residential-rentals" : "house-and-lot";
    case "Commercial space": return "retail-spaces";
    case "Commercial lot": return "commercial-lots";
    case "Office": return "offices";
    case "Warehouse": return "warehouses";
    case "Commissary": case "Production facility": return "factories";
    case "Agricultural property": return "agricultural-land";
    default: return "";
  }
}

/** Place names -> PSGC codes. An unknown city stays empty, so the member chooses it. */
export function place(p: { province: string; city: string }, { provinces, cities }: Locations) {
  const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/^(city|municipality) of\s+/, "").replace(/\s+city$/, "").trim();
  const prov = provinces.find((x) => norm(x.name) === norm(p.province)) ?? null;
  const same = cities.filter((c) => norm(c.name) === norm(p.city));
  const city = (prov ? same.find((c) => c.province_code === prov.code) : undefined) ?? (same.length === 1 && !prov ? same[0] : same.find((c) => !prov && !c.province_code)) ?? null;
  return { region_code: city?.region_code ?? prov?.region_code ?? "", province_code: city ? city.province_code : prov?.code ?? null, city_code: city?.code ?? "" };
}

/**
 * The facts flameph.org already wrote into the text (its storefrontText), one per line, as answers of our property form.
 * Only what is written there is used: the broker's name and PRC number come from the "Licensed broker:" line of
 * flameph.org's own checked record, and stay empty when that line is missing. Nothing is guessed.
 */
export function propertyDetails(p: Pick<FlameProperty, "offer" | "description">): Record<string, string | number> {
  const line = (label: string) => [...p.description.matchAll(new RegExp(`^${label}: (.+)$`, "gm"))].at(-1)?.[1].trim();
  const area = (label: string) => { const n = Number(line(label)?.match(/^([\d,.]+) sqm$/)?.[1].replace(/,/g, "")); return n > 0 ? n : undefined; };
  const broker = [...p.description.matchAll(/Licensed broker: ([^,\n]+(?:, (?:Jr|Sr|II|III|REB)\.?)*), PRC license no\. ([A-Za-z0-9-]+)/g)].at(-1);
  const found = {
    offer: p.offer, floor_area: area("Floor area"), lot_area: area("Lot area"), move_in: line("Cost to move in"), min_term: line("Shortest lease"), dues: line("Monthly dues"),
    available: line("Available from"), zoning: line("Allowed use \\(zoning\\)"), nearby: line("What is nearby"), broker_name: broker?.[1], prc_no: broker?.[2],
  };
  return Object.fromEntries(Object.entries(found).filter((e): e is [string, string | number] => e[1] != null && e[1] !== ""));
}

export function listingDraft(p: FlameProperty, categories: Cat[], locations: Locations, seller?: FlameSeller | null) {
  const sub = categorySlug(p);
  const cat = categories.find((c) => sub && c.slug === `${MAJOR}--${sub}`) ?? categories.find((c) => c.slug === MAJOR);
  return {
    kind: "service" as const, title: p.title, description: p.description, category_id: cat?.id ?? "",
    price_type: p.price ? ("fixed" as const) : ("message" as const), price_min: p.price, price_max: null,
    unit: p.offer === "lease" ? "month" : "property", moq: 1, stock_status: "in_stock" as const, condition: "new" as const, quantity_on_hand: null,
    details: {
      ...propertyDetails(p), ...(p.presell ? { offer: "presale" } : {}),
      ...(seller ? { posted_by: seller.postedBy, broker_name: seller.brokerName, prc_no: seller.prcNo } : {}),
    } as Record<string, unknown>, ...place(p, locations), images: p.photoUrls, tiers: [] as { min_qty: number; unit_price: number }[],
  };
}

// ---- The seller's store ---------------------------------------------------------------------------------------------------

/** What flameph.org has on file about an accredited Mapiles sales member, for their own store. */
export type FlameSeller = {
  name: string; postedBy: "broker" | "salesperson" | "referral"; sellerType: "real_estate_broker" | "real_estate_salesperson" | "referral_partner";
  province: string; city: string; mobile: string; brokerName: string; prcNo: string; dhsudNo: string; company: string; tagline: string; about: string;
};
export const PHONE = /^\+?\d[\d\s()-]{6,18}$/;

/** Null without the licensed broker's name and number: a store or listing is never made without them. */
export function cleanFlameSeller(raw: unknown): FlameSeller | null {
  if (!raw || typeof raw !== "object") return null;
  const s = raw as Record<string, unknown>, mobile = str(s.mobile, 20), brokerName = str(s.broker_name, 160), prcNo = str(s.prc_no, 40);
  if (!brokerName || !prcNo) return null;
  const postedBy = s.postedBy === "broker" || s.postedBy === "salesperson" ? s.postedBy : "referral";
  return {
    name: str(s.name, 60), postedBy, sellerType: postedBy === "broker" ? "real_estate_broker" : postedBy === "salesperson" ? "real_estate_salesperson" : "referral_partner",
    province: str(s.province, 80), city: str(s.city, 80), mobile: PHONE.test(mobile) ? mobile : "", brokerName, prcNo, dhsudNo: str(s.dhsud_no, 60),
    company: str(s.company, 160), tagline: str(s.tagline, 160), about: str(s.about, 2000),
  };
}

const sellerDetails = (s: FlameSeller) => Object.fromEntries(Object.entries({ broker_name: s.brokerName, prc_no: s.prcNo, company: s.company, dhsud_no: s.dhsudNo }).filter(([, v]) => v)) as Record<string, string>;

/** A new store, ready to use. Without a place on the member's profile, the place of the property they are adding. */
export function newStore(s: FlameSeller, locations: Locations, near?: { province: string; city: string } | null) {
  const own = place(s, locations), at = own.region_code || !near ? own : place(near, locations);
  return {
    name: s.name ? `${s.name} Real Estate` : "My Real Estate Store", seller_type: s.sellerType, industry: MAJOR, tagline: s.tagline || null, description: s.about || null,
    region_code: at.region_code || null, province_code: at.province_code, city_code: at.city_code || null, details: sellerDetails(s),
  };
}

export type StoreNow = { industry: string | null; tagline: string | null; description: string | null; details: Record<string, unknown> };
/** Fills only what a real estate store left empty. What the seller wrote stays, and a store of another industry is never touched. */
export function fillStore(now: StoreNow, s: FlameSeller, empty: boolean): Partial<StoreNow> | null {
  if (now.industry !== MAJOR && !(now.industry === null && empty)) return null;
  const details = { ...sellerDetails(s), ...Object.fromEntries(Object.entries(now.details).filter(([, v]) => v !== "" && v != null)) };
  const change: Partial<StoreNow> = {
    ...(now.industry ? {} : { industry: MAJOR }), ...(now.tagline?.trim() ? {} : s.tagline ? { tagline: s.tagline } : {}), ...(now.description?.trim() ? {} : s.about ? { description: s.about } : {}),
    ...(Object.keys(details).length > Object.keys(now.details).length ? { details } : {}),
  };
  return Object.keys(change).length ? change : null;
}
