// Share and earn (FLAME PH, owner approved 22 Dec 2026). FLAME PH keeps the one points balance and every rule.
// A FLAME PH member shares an offer with a link on flameph.org (/s/<code>); a visitor who opens it lands here with
// ?fse=<code>. This browser keeps the code (30 days, first-party, httpOnly), the order placed with it remembers it, and
// when the order is completed MarketplacePH tells FLAME PH, which reserves the sharer's sale points for 14 days (our
// dispute window). A dispute or cancellation tells FLAME PH to take them back. Separate from MarketplacePH's own cash
// affiliate links (/r/<code>), which are unchanged. No server import here, so the tests can load it.

export const SHARE_COOKIE = "mph_fse";
export const SHARE_COOKIE_DAYS = 30;
export const isShareLink = (v: unknown): v is string => typeof v === "string" && /^[A-Za-z0-9]{10}$/.test(v);

/** FLAME PH's public list of live Share and earn offers on MarketplacePH (points only, never pesos). */
export const SHARE_OFFERS_API = "https://www.flameph.org/api/ecosystem/share-earn?site=marketplaceph";
export const SHARE_PAGE = "https://www.flameph.org/account/rewards/share";

export type ShareOffer = { id: string; title: string; business: string; visitPoints: number; salePoints: number; url: string };
export type ShareOffers = { on: boolean; url: string; offers: ShareOffer[] };

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const int = (v: unknown) => (Number.isInteger(v) && (v as number) >= 0 && (v as number) <= 1_000_000 ? (v as number) : 0);

/** Keeps only well-formed offers with flameph.org links, at most 3. */
export function cleanShareOffers(raw: unknown): ShareOffers {
  const r = (raw ?? {}) as Record<string, unknown>;
  const list = Array.isArray(r.offers) ? r.offers : [];
  const offers: ShareOffer[] = [];
  for (const o of list) {
    const x = (o ?? {}) as Record<string, unknown>;
    const url = typeof x.url === "string" && x.url.startsWith("https://www.flameph.org/account/rewards/share/") && !/[\s"'<>]/.test(x.url) ? x.url : null;
    const title = text(x.title, 80), business = text(x.business, 120);
    if (!url || !title) continue;
    offers.push({ id: text(x.id, 40), title, business, visitPoints: int(x.visitPoints), salePoints: int(x.salePoints), url });
    if (offers.length >= 3) break;
  }
  return { on: r.on === true, url: SHARE_PAGE, offers };
}

/** Reads the offers on the server (cached 2 minutes). Never throws: "off" if FLAME PH can't be reached. */
export async function fetchShareOffers(): Promise<ShareOffers> {
  try {
    const r = await fetch(SHARE_OFFERS_API, { next: { revalidate: 120 }, signal: AbortSignal.timeout(2500) });
    return r.ok ? cleanShareOffers(await r.json()) : cleanShareOffers(null);
  } catch {
    return cleanShareOffers(null);
  }
}

/** What MarketplacePH sends FLAME PH for one order (signed, purpose "share-sale"). */
export function shareEvent(row: { order_id: string; link: string; kind: string; completed_at: string | null }, sub: string | null) {
  return row.kind === "void"
    ? { link: row.link, order: row.order_id, void: true }
    : { link: row.link, order: row.order_id, sub, completedAt: row.completed_at };
}
/** FLAME PH answers that mean "done, don't send again". "failed" and network errors are tried again later. */
export const FINAL_RESULTS = ["added", "duplicate", "covered", "pool_empty", "inactive", "unverified", "self", "own", "missing", "invalid", "unknown_member", "off", "voided", "already"];
