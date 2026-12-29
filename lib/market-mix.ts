import type { Cat, CategoryTab } from "@/lib/categories";
import type { ListingCardData } from "@/lib/domain";

type CatTab = Pick<Cat, "id" | "slug" | "tab" | "parent_id">;
/** Which discovery tab a listing belongs to: its major category's tab. Unknown categories count as products. */
export function tabOf(l: Pick<ListingCardData, "categories">, cats: CatTab[]): CategoryTab {
  const own = cats.find((c) => c.slug === l.categories?.slug);
  return (own?.parent_id ? cats.find((c) => c.id === own.parent_id) : own)?.tab ?? own?.tab ?? "products";
}

/**
 * A mixed shelf: one listing per store in turn (then a second from each, and so on), so one seller with many new posts
 * can't fill the home page. Input order (newest first) decides who goes first.
 */
export function takeTurns<T>(items: T[], ownerOf: (item: T) => string, max: number, perOwner = Infinity): T[] {
  const lines = new Map<string, T[]>();
  for (const it of items) lines.set(ownerOf(it), [...(lines.get(ownerOf(it)) ?? []), it]);
  const out: T[] = [];
  for (let round = 0; round < perOwner && out.length < max; round++) {
    const turn = [...lines.values()].flatMap((l) => l.slice(round, round + 1));
    if (!turn.length) break;
    out.push(...turn);
  }
  return out.slice(0, max);
}

/** Two shelves from the newest listings: things to buy, and services (with business opportunities). */
export function marketMix(listings: ListingCardData[], cats: CatTab[], max: number): { products: ListingCardData[]; services: ListingCardData[] } {
  const tab = (l: ListingCardData) => tabOf(l, cats), store = (l: ListingCardData) => l.stores.id;
  return {
    products: takeTurns(listings.filter((l) => tab(l) === "products" || tab(l) === "suppliers"), store, max, 3),
    services: takeTurns(listings.filter((l) => tab(l) === "services" || tab(l) === "negosyo"), store, max, 3),
  };
}

/** The network feed with at most `max` job posts in it, so jobs don't crowd out everything else. */
export function capJobs<T extends { kind: string }>(rows: T[], max = 3): { rows: T[]; hidden: number } {
  let jobs = 0;
  const kept = rows.filter((r) => r.kind !== "job" || ++jobs <= max);
  return { rows: kept, hidden: rows.length - kept.length };
}
