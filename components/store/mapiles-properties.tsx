import { Building2, MapPin } from "lucide-react";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import type { TFunction } from "@/lib/i18n/shared";
import { loadMapilesList } from "@/lib/mapiles-list";
import { MAPILES_SETTINGS_URL, readMapilesAsk, type MapilesProperty } from "@/lib/mapiles-list-data";

export function MapilesGrid({ items }: { items: MapilesProperty[] }) {
  return (
    <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {items.map((p) => (
        <li key={p.code} data-mapiles-property={p.code}>
          <a href={p.url} className="group flex h-full flex-col overflow-hidden rounded-2xl border border-border bg-white transition-shadow hover:shadow-md">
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
        </li>
      ))}
    </ul>
  );
}

export function MapilesNote({ note, t }: { note: string; t: TFunction }) {
  return <p className="whitespace-pre-line rounded-2xl bg-brand-soft p-3 text-sm text-brand-dark">{t("mapiles.opens")}{note && `\n${note}`}</p>;
}

/** For the store owner only: the one button that puts the whole Mapiles list on this storefront (or takes it off). */
export function MapilesSwitch({ on, t }: { on: boolean; t: TFunction }) {
  return (
    <div className="space-y-3 rounded-3xl border-2 border-brand/30 bg-white p-4" data-mapiles-switch={on ? "on" : "off"}>
      <h2 className="font-bold text-brand-dark">{t(on ? "mapiles.owner_on" : "mapiles.owner_off")}</h2>
      <p className="text-sm">{t(on ? "mapiles.owner_on_text" : "mapiles.owner_off_text")}</p>
      <a href={MAPILES_SETTINGS_URL} className={buttonClass(on ? "outline" : "primary", "md", "min-h-12 h-auto w-full py-2 text-center sm:w-auto")}>{t(on ? "mapiles.owner_change" : "mapiles.owner_button")}</a>
    </div>
  );
}

/** On the storefront: the newest properties and a button to all of them. Nothing for a store without the list. */
export async function MapilesShelf({ ownerId, slug, owner, realEstate, t }: { ownerId: string; slug: string; owner: boolean; realEstate: boolean; t: TFunction }) {
  const { list, down } = await loadMapilesList(ownerId, readMapilesAsk({}, 8));
  if (!list?.items.length) return owner && realEstate && !down ? <MapilesSwitch on={false} t={t} /> : null;
  return (
    <section aria-labelledby="mapiles" className="space-y-3" data-mapiles-shelf={list.total}>
      <h2 id="mapiles" className="text-lg font-bold text-brand-dark">{t("mapiles.title")} ({list.total.toLocaleString("en-PH")})</h2>
      <MapilesGrid items={list.items} />
      <Link href={`/store/${slug}/properties`} className={buttonClass("primary", "md", "min-h-12 h-auto w-full py-2 text-center sm:w-auto")}>{t("mapiles.see_all", { n: list.total.toLocaleString("en-PH") })}</Link>
      <MapilesNote note={list.note} t={t} />
      {owner && <MapilesSwitch on t={t} />}
    </section>
  );
}
