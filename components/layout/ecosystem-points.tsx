import type { TFunction } from "@/lib/i18n/shared";

/**
 * One FLAME PH points system on all four sites (owner, 21 Dec 2026). Same words as flameph.org's Rewards page and
 * NegosyoDepot's Me page. FLAME PH keeps the only balance; "Use my points" opens FLAME PH Rewards.
 * "Share and earn" is not built yet, so it says "coming soon".
 */
const SITES = [
  { name: "FLAME PH", href: "https://www.flameph.org/" },
  { name: "NegosyoDepot", href: "https://www.negosyodepot.com/" },
  { name: "MarketplacePH", href: "https://www.marketplaceph.com/" },
  { name: "Manager's Pizza", href: "https://www.managerspizza.com/" },
] as const;
export const FLAME_REWARDS_URL = "https://www.flameph.org/account/rewards";

export function EcosystemPoints({ t, full = false }: { t: TFunction; full?: boolean }) {
  return (
    <section aria-labelledby={full ? "eco-points-h-full" : "eco-points-h"} className={full ? "rounded-xl border border-border bg-white p-4" : "mt-4"} data-eco-points>
      <h2 id={full ? "eco-points-h-full" : "eco-points-h"} className="font-bold text-brand-dark">{t("eco.points_title")}</h2>
      <p className="text-xs">{t("eco.points_text")}</p>
      {full && (
        <ul className="mt-3 flex flex-wrap gap-2">
          {SITES.map((s) => (
            <li key={s.name}>
              <a href={s.href} className="inline-flex min-h-11 items-center rounded-full border border-border px-4 text-sm font-semibold text-brand-dark hover:border-brand">{s.name}</a>
            </li>
          ))}
        </ul>
      )}
      {full && (
        <p className="mt-3 text-sm" data-share-earn><b>{t("eco.share_earn_title")}</b> {t("eco.share_earn_text")}</p>
      )}
      <a href={FLAME_REWARDS_URL} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-brand underline">{t("eco.points_cta")}</a>
    </section>
  );
}
