import { Building2, MapPin } from "lucide-react";
import Link from "next/link";
import { TakeMapilesOff } from "@/components/sell/mapiles-auto";
import { buttonClass } from "@/components/ui/button";
import type { TFunction } from "@/lib/i18n/shared";
import { MAPILES_SETTINGS_URL, type MapilesList, type MapilesProperty } from "@/lib/mapiles-list-data";

/** `edit`: on the seller's own pages, the button that makes one property their own listing. */
export function MapilesGrid({ items, edit }: { items: MapilesProperty[]; edit?: string }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((p) => (
        <li key={p.code} data-mapiles-property={p.code} className="flex flex-col gap-1">
          <a href={p.url} className="group flex flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-white transition-shadow hover:shadow-md">
            <div className="relative aspect-[4/3] overflow-hidden bg-muted">
              {p.photo
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={p.photo} alt="" width={400} height={300} loading="lazy" decoding="async" className="absolute inset-0 h-full w-full object-cover" />
                : <Building2 size={40} className="absolute inset-0 m-auto text-muted-foreground" aria-hidden />}
              <span className="absolute left-2 top-2 rounded-full bg-white px-2.5 py-0.5 text-xs font-bold text-brand-dark">{p.offer}</span>
            </div>
            <div className="flex flex-1 flex-col gap-1 p-3">
              <p className="font-extrabold text-brand-dark [overflow-wrap:anywhere]">{p.price}</p>
              <p className="line-clamp-2 text-sm font-medium [overflow-wrap:anywhere] group-hover:underline">{p.title}</p>
              <p className="text-xs">{[p.kind, p.size].filter(Boolean).join(" · ")}</p>
              <p className="mt-auto flex items-start gap-1 pt-1 text-xs text-muted-foreground"><MapPin size={12} className="mt-0.5 shrink-0" aria-hidden /> <span className="line-clamp-2">{p.place}</span></p>
            </div>
          </a>
          {edit && <Link href={`/sell/property/${p.code}`} prefetch={false} className="inline-flex min-h-11 items-center justify-center text-center text-sm font-semibold text-brand underline">{edit}</Link>}
        </li>
      ))}
    </ul>
  );
}

export function MapilesNote({ note, t }: { note: string; t: TFunction }) {
  return <p className="whitespace-pre-line rounded-2xl bg-brand-soft p-3 text-sm text-brand-dark">{t("mapiles.opens")}{note && `\n${note}`}</p>;
}

/** For the seller only: the list is on, with the ways to change it. */
export function MapilesOn({ t }: { t: TFunction }) {
  return (
    <div className="space-y-3 rounded-3xl border-2 border-brand/30 bg-white p-4" data-mapiles-on>
      <h2 className="font-bold text-brand-dark">{t("mapiles.owner_on")}</h2>
      <p className="text-sm">{t("mapiles.owner_on_text")}</p>
      <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap">
        <a href={`${MAPILES_SETTINGS_URL}#mine`} className={buttonClass("outline", "md", "min-h-12 h-auto w-full py-2 text-center sm:w-auto")}>{t("fprop.add_own")}</a>
        <TakeMapilesOff />
      </div>
    </div>
  );
}

/** Does this list show on this store? It is on by itself for real estate stores, and on any other store only when the seller pressed the button. */
export const showsOn = (list: MapilesList | null, realEstate: boolean): list is MapilesList => !!list?.items.length && (realEstate || list.chosen);

/** On the storefront: the newest properties and a button to all of them. Nothing for a store without the list. */
export function MapilesShelf({ list, slug, owner, skip = [], t }: { list: MapilesList; slug: string; owner: boolean; /** Properties this store already has as its own listings. */ skip?: string[]; t: TFunction }) {
  const items = list.items.filter((p) => !skip.includes(p.code)).slice(0, 8), n = list.total.toLocaleString("en-PH");
  if (!items.length) return null;
  return (
    <section aria-labelledby="mapiles" className="space-y-3" data-mapiles-shelf={list.total}>
      <h2 id="mapiles" className="text-lg font-bold text-brand-dark">{t("mapiles.title")} ({n})</h2>
      <MapilesGrid items={items} edit={owner ? t("mapiles.make_own") : undefined} />
      <Link href={`/store/${slug}/properties`} className={buttonClass("primary", "md", "min-h-12 h-auto w-full py-2 text-center sm:w-auto")}>{t("mapiles.see_all", { n })}</Link>
      <MapilesNote note={list.note} t={t} />
      {owner && <MapilesOn t={t} />}
    </section>
  );
}
