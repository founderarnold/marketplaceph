import type { Cat } from "@/lib/categories";
import type { Locations } from "@/lib/data";

/**
 * "Copy to my MarketplacePH storefront" (owner, 28 Dec 2026): turns a Mapiles property from flameph.org into the values of
 * the "post a listing" form. The member still sees everything first and presses Post. Pure, so the tests run it directly.
 */
export type FlameProperty = {
  code: string; title: string; propertyType: string; offer: "lease" | "sale"; price: number | null;
  province: string; city: string; description: string; photoUrls: string[]; url: string;
};

export const PROPERTY_CODE = /^RE-\d{4,6}$/;
/** flameph.org's own folder for property photos. Nothing else is read. */
const PHOTO = /^https:\/\/ltkvrqaihkmpsdmcwhtg\.supabase\.co\/storage\/v1\/object\/public\/media\/property-photos\/[A-Za-z0-9_-]+\.(jpg|webp|png)$/;
const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Checks every field of flameph.org's answer again here; null when it can't be used. */
export function cleanFlameProperty(raw: unknown): FlameProperty | null {
  if (!raw || typeof raw !== "object") return null;
  const p = raw as Record<string, unknown>;
  const code = str(p.code, 12), title = str(p.title, 120);
  if (!PROPERTY_CODE.test(code) || title.length < 3 || (p.offer !== "lease" && p.offer !== "sale")) return null;
  return {
    code, title, offer: p.offer, propertyType: str(p.propertyType, 60),
    price: typeof p.price === "number" && p.price > 0 && p.price <= 5_000_000_000 ? p.price : null,
    province: str(p.province, 80), city: str(p.city, 80), description: str(p.description, 5000),
    photoUrls: Array.isArray(p.photoUrls) ? p.photoUrls.filter((x): x is string => typeof x === "string" && PHOTO.test(x)).slice(0, 8) : [],
    url: `https://www.flameph.org/real-estate-for-msmes/properties/${code}`,
  };
}

const MAJOR = "real-estate-commercial";
export const isRealEstate = (slug: string | null | undefined) => slug === MAJOR || !!slug?.startsWith(`${MAJOR}--`);

function categorySlug(p: FlameProperty): string {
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
function place(p: FlameProperty, { provinces, cities }: Locations) {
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

export function listingDraft(p: FlameProperty, categories: Cat[], locations: Locations) {
  const sub = categorySlug(p);
  const cat = categories.find((c) => sub && c.slug === `${MAJOR}--${sub}`) ?? categories.find((c) => c.slug === MAJOR);
  return {
    kind: "service" as const, title: p.title, description: p.description, category_id: cat?.id ?? "",
    price_type: p.price ? ("fixed" as const) : ("message" as const), price_min: p.price, price_max: null,
    unit: p.offer === "lease" ? "month" : "property", moq: 1, stock_status: "in_stock" as const, condition: "new" as const, quantity_on_hand: null,
    details: propertyDetails(p) as Record<string, unknown>, ...place(p, locations), images: [] as string[], tiers: [] as { min_qty: number; unit_price: number }[],
  };
}
