import type { TFunction } from "@/lib/i18n/shared";
import type { ShareOffers } from "@/lib/share-earn";

/**
 * One FLAME PH points system on all four sites (owner, 21 Dec 2026). Same words as flameph.org's Rewards page and
 * NegosyoDepot's Me page. FLAME PH keeps the only balance; "Use my points" opens FLAME PH Rewards.
 * "Share and earn" (FLAME PH, 22 Dec 2026): while FLAME PH has it switched off this says "coming soon"; once on, the
 * account page shows up to 3 live offers for MarketplacePH stores. Points only, never peso values.
 */
const SITES = [
  { name: "FLAME PH", href: "https://www.flameph.org/" },
  { name: "NegosyoDepot", href: "https://www.negosyodepot.com/" },
  { name: "MarketplacePH", href: "https://www.marketplaceph.com/" },
  { name: "Manager's Pizza", href: "https://www.managerspizza.com/" },
] as const;
export const FLAME_REWARDS_URL = "https://www.flameph.org/account/rewards";

export function EcosystemPoints({ t, full = false, share = null }: { t: TFunction; full?: boolean; share?: ShareOffers | null }) {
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
      {full && (share?.on ? <ShareEarnLive t={t} share={share} /> : (
        <p className="mt-3 text-sm" data-share-earn><b>{t("eco.share_earn_title")}</b> {t("eco.share_earn_text")}</p>
      ))}
      <a href={FLAME_REWARDS_URL} className="mt-2 inline-flex min-h-11 items-center text-sm font-bold text-brand underline">{t("eco.points_cta")}</a>
    </section>
  );
}

/** Live Share and earn offers (FLAME PH keeps the rules; sharing happens on flameph.org). Mobile first: one column,
 * two from 600px; long names wrap and large point numbers stay inside the card. */
function ShareEarnLive({ t, share }: { t: TFunction; share: ShareOffers }) {
  return (
    <div className="mt-3 rounded-lg bg-brand-soft p-3" data-share-earn="live">
      <p className="text-sm"><b>{t("eco.share_earn_live_title")}</b> {t("eco.share_earn_live_text")}</p>
      {share.offers.length > 0 && (
        <ul className="mt-2 grid gap-2 min-[600px]:grid-cols-2">
          {share.offers.map((o) => (
            <li key={o.id} className="min-w-0 rounded-lg border border-border bg-white p-3">
              <p className="break-words text-sm font-bold text-brand-dark">{o.title}</p>
              {o.business && <p className="break-words text-xs">{o.business}</p>}
              <p className="mt-1 text-xs tabular-nums">
                {o.visitPoints > 0 && t("eco.share_earn_visit", { n: o.visitPoints.toLocaleString("en-PH") })}
                {o.visitPoints > 0 && o.salePoints > 0 && " · "}
                {o.salePoints > 0 && t("eco.share_earn_sale", { n: o.salePoints.toLocaleString("en-PH") })}
              </p>
              <a href={o.url} className="mt-1 inline-flex min-h-11 items-center text-sm font-bold text-brand underline">{t("eco.share_earn_share")}</a>
            </li>
          ))}
        </ul>
      )}
      <a href={share.url} className="inline-flex min-h-11 items-center text-sm font-bold text-brand underline">{t("eco.share_earn_all")}</a>
    </div>
  );
}
