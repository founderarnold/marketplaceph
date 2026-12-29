import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { ListingGrid } from "@/components/listing/listing-card";
import { buttonClass } from "@/components/ui/button";
import { getT } from "@/lib/i18n/server";
import { MAJOR } from "@/lib/flame-property-draft";
import { someHomes } from "@/lib/property-pool";

/** Homes, lots and business spaces from flameph.org on our home pages: a few, other ones every day, and the way to all of them. */
export async function HomesRow({ n = 5, cards = true }: { n?: number; cards?: boolean }) {
  const [{ t, locale }, { items, total }] = await Promise.all([getT(), someHomes(n)]);
  if (!total) return null;
  const all = `/search?category=${MAJOR}`, many = total.toLocaleString("en-PH");
  if (!cards) return <p data-homes={total}><Link href={all} className={buttonClass("outline", "md", "min-h-12 h-auto w-full py-2 text-center sm:w-auto")}>{t("homes.see_all", { n: many })}</Link></p>;
  return (
    <section aria-labelledby="homes" className="space-y-3" data-homes={total}>
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="homes" className="text-xl font-bold text-brand-dark">{t("homes.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("homes.sub")}</p>
        </div>
        <Link href={all} className="inline-flex min-h-11 items-center gap-0.5 text-sm font-semibold text-brand hover:underline">{t("homes.see_all", { n: many })} <ChevronRight size={16} aria-hidden /></Link>
      </div>
      <ListingGrid items={items} t={t} locale={locale} />
    </section>
  );
}
