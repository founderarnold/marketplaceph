import type { Metadata } from "next";
import { Suspense } from "react";
import { TOPIC_ICON, TipCard, today } from "@/components/home/daily-tips";
import { PageSkeleton } from "@/components/layout/page-skeleton";
import { JOB_TOPICS, MARKET_TOPICS, TIPS, daily } from "@/lib/daily-tips";
import { getT } from "@/lib/i18n/server";

export const metadata: Metadata = {
  title: "Tips and trivia",
  description: "Short, practical tips on selling, buying, resumes, job interviews and hiring in the Philippines, in English and Taglish.",
  alternates: { canonical: "/tips" },
};

const TOPICS = [...JOB_TOPICS, ...MARKET_TOPICS];

/** Every tip in one place, by topic; today's cards from the home page are marked. */
async function AllTips() {
  const [{ t, locale }, day] = await Promise.all([getT(), today()]);
  return (
    <div className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-extrabold text-brand-dark md:text-3xl">{t("tips.page_title")}</h1>
        <p className="text-muted-foreground">{t("tips.page_sub")}</p>
      </header>
      <nav aria-label={t("tips.jump")}>
        <ul className="flex flex-wrap gap-2">
          {TOPICS.map((topic) => {
            const Icon = TOPIC_ICON[topic];
            return <li key={topic}><a href={`#${topic}`} className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-border bg-white px-4 text-sm font-semibold text-brand-dark hover:border-brand hover:text-brand"><Icon size={16} className="text-brand" aria-hidden /> {t(`tips.topic.${topic}`)}</a></li>;
          })}
        </ul>
      </nav>
      {TOPICS.map((topic) => (
        <section key={topic} id={topic} aria-labelledby={`${topic}-h`} className="scroll-mt-44 space-y-3">
          <h2 id={`${topic}-h`} className="text-xl font-bold text-brand-dark">{t(`tips.topic.${topic}`)}</h2>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {TIPS[topic].map((tip) => <li key={tip.id}><TipCard tip={tip} topic={topic} t={t} locale={locale} isToday={daily(topic, day).id === tip.id} /></li>)}
          </ul>
        </section>
      ))}
      <p className="text-sm text-muted-foreground">{t("tips.law_note")}</p>
    </div>
  );
}

export default function TipsPage() {
  return <Suspense fallback={<PageSkeleton />}><AllTips /></Suspense>;
}
