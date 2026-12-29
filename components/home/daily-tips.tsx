import {
  Building2, ChevronRight, FileText, Handshake, HelpCircle, Lightbulb, MessagesSquare, Network, Send, ShoppingBag, Store, Trophy,
} from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { JOB_TOPICS, MARKET_TOPICS, daily, manilaDay, say, type Tip, type TipTopic } from "@/lib/daily-tips";
import { getMarketPulse } from "@/lib/data";
import { nowMs } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import type { TFunction } from "@/lib/i18n/shared";
import { cn } from "@/lib/utils";

export const TOPIC_ICON: Record<TipTopic, typeof Store> = {
  sell: Store, buy: ShoppingBag, ecosystem: Network, resume: FileText, apply: Send, interview: MessagesSquare,
  manners: Handshake, convince: Trophy, trivia: HelpCircle, hire: Building2,
};

/** One tip. A trivia card shows its question first; the answer opens with a tap, with no script needed. */
export function TipCard({ tip, topic, t, locale, isToday = false }: { tip: Tip; topic: TipTopic; t: TFunction; locale: string; isToday?: boolean }) {
  const Icon = TOPIC_ICON[topic], body = <p className="text-sm leading-relaxed text-foreground">{say(tip.body, locale)}</p>;
  const link = "inline-flex min-h-11 w-fit items-center gap-0.5 text-sm font-semibold text-brand hover:underline";
  return (
    <article className="flex h-full w-full flex-col gap-1.5 rounded-xl border border-border bg-white p-4" data-tip={tip.id}>
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-accent-strong">
        <Icon size={16} className="shrink-0" aria-hidden /> {t(`tips.topic.${topic}`)}
        {isToday && <span className="ml-auto rounded-full bg-accent-soft px-2 py-0.5 normal-case tracking-normal">{t("tips.today")}</span>}
      </p>
      <h3 className="font-bold leading-snug text-brand-dark">{say(tip.question ?? tip.title, locale)}</h3>
      {tip.question ? (
        <details>
          <summary className="flex min-h-11 w-fit cursor-pointer items-center text-sm font-semibold text-brand underline">{t("tips.answer")}</summary>
          {body}
        </details>
      ) : body}
      <div className="mt-auto">
        {tip.source && <p className="text-xs text-muted-foreground">{t("tips.source", { source: tip.source })}</p>}
        {tip.link && (tip.link.href.startsWith("/")
          ? <Link href={tip.link.href} className={link}>{say(tip.link.label, locale)} <ChevronRight size={16} aria-hidden /></Link>
          : <a href={tip.link.href} className={link}>{say(tip.link.label, locale)} <ChevronRight size={16} aria-hidden /></a>)}
      </div>
    </article>
  );
}

/** Today's day number, read at the visit and never kept in a stored page. */
export async function today(): Promise<number> {
  await connection();
  return manilaDay(nowMs());
}

/** Phones swipe the cards sideways; wide pages show them as a grid. The signed-in home's narrow column always swipes. */
function Cards({ topics, day, t, locale, compact, more }: { topics: readonly TipTopic[]; day: number; t: TFunction; locale: string; compact: boolean; more: string }) {
  return (
    <ul className={cn("flex snap-x gap-3 overflow-x-auto pb-2", !compact && "md:grid md:grid-cols-2 md:overflow-visible md:pb-0 lg:grid-cols-4")}>
      {topics.map((topic) => (
        <li key={topic} className={cn("flex w-72 shrink-0 snap-start", !compact && "md:w-auto")}><TipCard tip={daily(topic, day)} topic={topic} t={t} locale={locale} /></li>
      ))}
      <li className={cn("flex w-40 shrink-0 snap-start", !compact && "md:w-auto")}>
        <Link href={more} className="flex w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed border-border bg-white/60 p-4 text-center font-bold text-brand hover:border-brand hover:bg-white">
          {t("tips.more")} <ChevronRight size={20} aria-hidden />
        </Link>
      </li>
    </ul>
  );
}

/** Selling, buying and ecosystem tips, other ones every day, with what is happening on the site now. */
export async function MarketTips({ compact = false }: { compact?: boolean }) {
  const [{ t, locale }, pulse, day] = await Promise.all([getT(), getMarketPulse(), today()]);
  const facts = [
    { n: pulse.items, href: "/search", key: "pulse.items" }, { n: pulse.requests, href: "/looking-for", key: "pulse.requests" }, { n: pulse.jobs, href: "/jobs", key: "pulse.jobs" },
  ].filter((f) => f.n > 0);
  return (
    <section aria-labelledby="mtips-h" className="space-y-3 rounded-2xl bg-accent-soft p-4" data-home="market-tips">
      <div>
        <h2 id="mtips-h" className="flex items-center gap-2 text-lg font-bold text-brand-dark"><Lightbulb size={20} className="shrink-0 text-accent-strong" aria-hidden /> {t("tips.market_title")}</h2>
        <p className="text-sm text-foreground">{t("tips.market_sub")}</p>
      </div>
      {facts.length > 0 && (
        <ul aria-label={t("pulse.label")} className="flex flex-wrap gap-2">
          {facts.map((f) => <li key={f.key}><Link href={f.href} className="inline-flex min-h-11 items-center rounded-full bg-white px-4 text-sm font-bold text-brand-dark hover:text-brand">{t(f.key, { n: f.n })}</Link></li>)}
        </ul>
      )}
      <Cards topics={MARKET_TOPICS} day={day} t={t} locale={locale} compact={compact} more="/tips#sell" />
    </section>
  );
}

/** Trivia and tips for people looking for work and for businesses hiring, other ones every day. */
export async function CareerTips({ compact = false }: { compact?: boolean }) {
  const [{ t, locale }, day] = await Promise.all([getT(), today()]);
  return (
    <section aria-labelledby="ctips-h" className="space-y-3 rounded-2xl bg-brand-soft p-4" data-home="career-tips">
      <div>
        <h2 id="ctips-h" className="flex items-center gap-2 text-lg font-bold text-brand-dark"><Trophy size={20} className="shrink-0 text-brand" aria-hidden /> {t("tips.career_title")}</h2>
        <p className="text-sm text-foreground">{t("tips.career_sub")}</p>
      </div>
      <Cards topics={JOB_TOPICS} day={day} t={t} locale={locale} compact={compact} more="/tips#resume" />
    </section>
  );
}
