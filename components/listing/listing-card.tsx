import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, MapPin } from "lucide-react";
import { StockBadge, VerificationBadge } from "@/components/listing/badges";
import type { ListingCardData } from "@/lib/domain";
import { priceLabel } from "@/lib/format";
import { cardFacts, scopeOf, unitSuffix } from "@/lib/industries";
import type { TFunction } from "@/lib/i18n/shared";
import { firstThumb } from "@/lib/images";
import { cn } from "@/lib/utils";

/** `priority` marks above-the-fold cards: eager-load their image (the first one is the likely LCP element). */
export function ListingCard({ l, t, locale, priority }: { l: ListingCardData; t: TFunction; locale: string; priority?: "high" | "eager" }) {
  const slug = l.categories?.slug;
  const short = cardFacts(slug, l.details, locale);
  const soldOut = l.stock_status === "out_of_stock";
  const box = "group flex flex-col overflow-hidden rounded-2xl border border-border bg-white transition-shadow hover:shadow-md";
  const inside = (
    <>
      <div className="relative aspect-square overflow-hidden bg-muted">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={firstThumb(l.listing_images)}
          alt={l.title}
          width={400}
          height={400}
          loading={priority ? "eager" : "lazy"}
          fetchPriority={priority === "high" ? "high" : undefined}
          decoding="async"
          className={cn("absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-105", soldOut && "opacity-60 grayscale")}
        />
        <div className="absolute left-2 top-2 flex flex-col items-start gap-1">
          <StockBadge status={l.stock_status} scope={scopeOf(slug)} t={t} />
          {l.condition !== "new" && <Badge tone="accent">{t(`cond.${l.condition}`)}</Badge>}
        </div>
      </div>
      <div className="flex flex-1 flex-col gap-1 p-3">
        <p className="text-lg font-extrabold text-brand-dark">{priceLabel(l, t)}<span className="text-xs font-semibold text-muted-foreground">{unitSuffix(l)}</span></p>
        <p className="line-clamp-2 min-h-10 text-sm font-medium text-foreground">{l.title}</p>
        {short.length > 0 && <p className="line-clamp-2 text-xs font-medium text-foreground" data-card-facts>{short.join(" · ")}</p>}
        {l.moq > 1 && (
          <p className="text-xs text-muted-foreground">
            {t("listing.moq")}: {l.moq} {l.unit}
          </p>
        )}
        <p className="mt-auto flex items-center gap-1 pt-1 text-xs text-muted-foreground">
          <MapPin size={12} aria-hidden /> {l.psgc_cities?.name ?? "—"}
        </p>
        <div className="flex flex-wrap items-center gap-1 pt-1">
          <span className="truncate text-xs font-medium text-foreground">{l.stores.name}</span>
          {l.href ? <span className="flex items-center gap-1 text-xs text-muted-foreground"><ExternalLink size={12} aria-hidden /> {t("mapiles.on_flame")}</span> : <VerificationBadge level={l.stores.verification_level} t={t} />}
        </div>
      </div>
    </>
  );
  // A property from flameph.org opens on its own page there.
  return l.href ? <a href={l.href} className={box} data-property={l.id}>{inside}</a> : <Link href={`/listing/${l.id}`} className={box}>{inside}</Link>;
}

export function ListingGrid({ items, t, locale }: { items: ListingCardData[]; t: TFunction; locale: string }) {
  if (items.length === 0) {
    return <p className="rounded-2xl bg-muted p-8 text-center text-muted-foreground">{t("search.empty")}</p>;
  }
  return (
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
      {items.map((l, i) => (
        <ListingCard key={l.id} l={l} t={t} locale={locale} priority={i === 0 ? "high" : i < 4 ? "eager" : undefined} />
      ))}
    </div>
  );
}
