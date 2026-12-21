import { BadgeCheck, Bike, Boxes, ChevronRight, ShoppingBag, Store, Users } from "lucide-react";
import Link from "next/link";
import { buttonClass } from "@/components/ui/button";
import type { TFunction } from "@/lib/i18n/shared";

/**
 * Which site is for you (owner, 21 Dec 2026): MarketplacePH is for retail (B2C, one piece or a few, for yourself or
 * your family); NegosyoDepot is for business-to-business buying and selling (bulk orders, suppliers, group orders,
 * franchises, businesses for sale). Active B2B members there can be considered to pre-qualify as FLAME PH chapter
 * builders, meetup venues or community leaders; FLAME PH's chapter team still reviews every application.
 * `compact` is the short version for the signed-in Business Home.
 */
export const NEGOSYODEPOT = "https://www.negosyodepot.com/";
export const NEGOSYODEPOT_BULK = "https://www.negosyodepot.com/#/requirements/new";
export const FLAME_CHAPTER = "https://www.flameph.org/get-involved/chapter-builder";

const ADVANTAGES = [
  { key: "adv1", icon: ShoppingBag },
  { key: "adv2", icon: BadgeCheck },
  { key: "adv3", icon: Bike },
  { key: "adv4", icon: Store },
] as const;

function B2BPanel({ t, compact }: { t: TFunction; compact: boolean }) {
  return (
    <section aria-labelledby={compact ? "guide-b2b-c" : "guide-b2b"} className="rounded-2xl border-2 border-brand bg-brand-soft p-4">
      <h3 id={compact ? "guide-b2b-c" : "guide-b2b"} className="flex items-start gap-2 font-extrabold leading-snug text-brand-dark">
        <Boxes size={20} className="mt-0.5 shrink-0 text-brand" aria-hidden /> {t("guide.b2b_title")}
      </h3>
      <p className="mt-1 text-sm text-foreground">{t(compact ? "guide.b2b_body_short" : "guide.b2b_body")}</p>
      <p className="mt-2 flex items-start gap-2 text-sm text-foreground">
        <Users size={18} className="mt-0.5 shrink-0 text-brand" aria-hidden /> <span>{t("guide.b2b_leader")}</span>
      </p>
      <ul className="mt-3 flex flex-wrap gap-2">
        <li><a href={NEGOSYODEPOT_BULK} className={buttonClass("primary", "md", "rounded-full")}>{t("guide.b2b_cta")}</a></li>
        <li><a href={NEGOSYODEPOT} className={buttonClass("outline", "md", "rounded-full bg-white")}>{t("guide.b2b_cta2")}</a></li>
        <li>
          <a href={FLAME_CHAPTER} className="inline-flex min-h-11 items-center gap-1 px-2 text-sm font-semibold text-brand underline">
            {t("guide.b2b_leader_cta")} <ChevronRight size={16} aria-hidden />
          </a>
        </li>
      </ul>
    </section>
  );
}

export function SiteGuide({ t, compact = false }: { t: TFunction; compact?: boolean }) {
  if (compact) {
    return (
      <section aria-labelledby="guide-c" className="space-y-3 rounded-2xl border border-border bg-white p-4" data-site-guide="compact">
        <div>
          <h2 id="guide-c" className="font-extrabold text-brand-dark">{t("guide.compact_title")}</h2>
          <p className="text-sm text-muted-foreground">{t("guide.compact_body")}</p>
        </div>
        <B2BPanel t={t} compact />
      </section>
    );
  }
  return (
    <section aria-labelledby="guide-h" className="space-y-4 rounded-3xl border border-border bg-white p-5 md:p-6" data-site-guide="full">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wide text-accent-strong">{t("guide.kicker")}</p>
        <h2 id="guide-h" className="mt-1 text-xl font-extrabold leading-tight text-brand-dark md:text-2xl">{t("guide.title")}</h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("guide.body")}</p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div>
          <ul className="grid gap-3 sm:grid-cols-2">
            {ADVANTAGES.map(({ key, icon: Icon }) => (
              <li key={key} className="flex gap-3 rounded-2xl bg-accent-soft p-4">
                <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-white text-accent-strong"><Icon size={20} aria-hidden /></span>
                <span>
                  <span className="block font-bold text-brand-dark">{t(`guide.${key}_title`)}</span>
                  <span className="block text-sm text-muted-foreground">{t(`guide.${key}_body`)}</span>
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link href="/search" className={buttonClass("accent", "md", "rounded-full")}>{t("guide.cta")}</Link>
            <Link href="/sell/new" className={buttonClass("outline", "md", "rounded-full")}>{t("guide.cta_sell")}</Link>
          </div>
        </div>
        <B2BPanel t={t} compact={false} />
      </div>
    </section>
  );
}
