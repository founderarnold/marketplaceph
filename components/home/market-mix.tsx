import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { ListingCard } from "@/components/listing/listing-card";
import { getCategories, getLatestListings } from "@/lib/data";
import type { ListingCardData } from "@/lib/domain";
import { getT } from "@/lib/i18n/server";
import { marketMix } from "@/lib/market-mix";
import { cn } from "@/lib/utils";

/**
 * Products and services from different sellers (owner, 29 Dec 2026: "show different products and services instead of
 * just showing list of job posts"). One post per store at a time, so one seller's new posts can't fill the page.
 * `compact` is for the narrow middle column of the signed-in home.
 */
export async function MarketMix({ compact = false }: { compact?: boolean }) {
  const [{ t, locale }, cats, latest] = await Promise.all([getT(), getCategories(), getLatestListings(200)]);
  const { products, services } = marketMix(latest, cats, compact ? 8 : 10);
  if (!products.length && !services.length) return null;
  const shelf = (id: string, title: string, items: ListingCardData[], href: string) => items.length > 0 && (
    <div data-shelf={id}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 className="font-bold text-brand-dark">{title}</h3>
        <Link href={href} aria-label={`${t("home.see_all")}: ${title}`} className="inline-flex min-h-11 shrink-0 items-center gap-0.5 text-sm font-semibold text-brand hover:underline">{t("home.see_all")} <ChevronRight size={16} aria-hidden /></Link>
      </div>
      <ul className="flex snap-x gap-3 overflow-x-auto pb-2">
        {items.map((l) => <li key={l.id} className={cn("flex w-40 shrink-0 snap-start [&>*]:w-full", compact ? "sm:w-44" : "sm:w-48 lg:w-52")}><ListingCard l={l} t={t} locale={locale} /></li>)}
      </ul>
    </div>
  );
  return (
    <section aria-labelledby="mix-h" className={cn("space-y-3", compact && "rounded-2xl border border-border bg-white p-4")} data-home="mix">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 id="mix-h" className={cn("font-bold text-brand-dark", compact ? "text-lg" : "text-xl")}>{t("mix.title")}</h2>
          <p className="text-sm text-muted-foreground">{t("mix.sub")}</p>
        </div>
        <Link href="/sell/new" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">{t("mix.offer")}</Link>
      </div>
      {shelf("products", t("mix.products"), products, "/search")}
      {shelf("services", t("mix.services"), services, "/categories?tab=services")}
    </section>
  );
}
