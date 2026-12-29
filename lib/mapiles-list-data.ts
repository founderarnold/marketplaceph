/**
 * "Properties from Mapiles Realty" on an approved partner's storefront (owner, 29 Dec 2026). flameph.org sends the list,
 * one page at a time, only for a partner who turned it on there. Nothing is copied here, so it always agrees with
 * flameph.org. This file only checks what came in: every link must lead to a property page on flameph.org.
 */
export const MAPILES_SETTINGS_URL = "https://www.flameph.org/account/mapiles-properties";
export type MapilesProperty = { code: string; title: string; offer: string; price: string; place: string; kind: string; size: string; photo: string | null; url: string };
export type MapilesList = { total: number; found: number; page: number; pages: number; note: string; types: string[]; provinces: string[]; items: MapilesProperty[]; /** The seller pressed a button for it. Until then it is on by itself, for real estate stores. */ chosen: boolean };
export type MapilesAsk = { page: number; size: number; q: string; type: string; offer: string; province: string };

const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const count = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
const words = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map((x) => line(x, 60)).filter(Boolean))].slice(0, 100) : []);

/** Why flameph.org sent no list. */
export type MapilesWhy = "not_linked" | "not_seller" | "off";
export const whyNot = (raw: unknown): MapilesWhy => {
  const why = (raw as { why?: unknown } | null)?.why;
  return why === "not_linked" || why === "not_seller" ? why : "off";
};

export function cleanMapilesList(raw: unknown): MapilesList | null {
  const o = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  if (o.result !== "ok" || !Array.isArray(o.items)) return null;
  const items = o.items.slice(0, 24).flatMap((x): MapilesProperty[] => {
    const p = (x && typeof x === "object" ? x : {}) as Record<string, unknown>;
    const code = line(p.code, 12), title = line(p.title, 160), url = line(p.url, 300), photo = line(p.photo, 900);
    if (!/^RE-\d{4,8}$/.test(code) || !title || !(url + "?").startsWith(`https://www.flameph.org/real-estate-for-msmes/properties/${code}?`)) return [];
    return [{ code, title, offer: line(p.offer, 30), price: line(p.price, 60), place: line(p.place, 160), kind: line(p.kind, 60), size: line(p.size, 40), photo: photo.startsWith("https://") ? photo : null, url }];
  });
  return { total: count(o.total), found: count(o.found), page: Math.max(1, count(o.page)), pages: Math.max(1, count(o.pages)), note: typeof o.note === "string" ? o.note.trim().slice(0, 1500) : "", types: words(o.types), provinces: words(o.provinces), items, chosen: o.chosen !== false };
}

type Params = Record<string, string | string[] | undefined>;
/** What the visitor chose, short and in one shape, so equal questions share one saved answer. */
export function readMapilesAsk(sp: Params, size = 24): MapilesAsk {
  const one = (k: string, max: number) => line(Array.isArray(sp[k]) ? sp[k][0] : sp[k], max);
  const offer = one("offer", 10);
  return { page: Math.min(500, Math.max(1, Math.floor(Number(one("page", 4))) || 1)), size, q: one("q", 80).toLowerCase(), type: one("type", 60), offer: offer === "sale" || offer === "lease" ? offer : "", province: one("province", 60) };
}
export function mapilesHref(slug: string, ask: MapilesAsk, page: number): string {
  const q = new URLSearchParams(Object.entries({ q: ask.q, type: ask.type, offer: ask.offer, province: ask.province, page: page > 1 ? String(page) : "" }).filter(([, v]) => v));
  return `/store/${slug}/properties${q.size ? `?${q}` : ""}`;
}
