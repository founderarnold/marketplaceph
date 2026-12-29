import { BriefcaseBusiness, ExternalLink, Newspaper } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { NewsPicture } from "@/components/home/news-picture";
import { nowMs, timeAgo } from "@/lib/format";
import { getT } from "@/lib/i18n/server";
import type { NewsKind } from "@/lib/job-news";
import { getJobNews } from "@/lib/job-news-server";
import { cn } from "@/lib/utils";

const TONE: Record<NewsKind, string> = {
  hiring: "bg-success-soft text-success", gov: "bg-brand-soft text-brand-dark", pay: "bg-accent-soft text-accent-strong",
  ofw: "bg-[#f3e8ff] text-[#6d28d9]", work: "bg-muted text-foreground",
};

const OFFICIAL = [
  { href: "https://www.csc.gov.ph/career/", label: "jnews.csc" },
  { href: "https://dmw.gov.ph/", label: "jnews.dmw" },
  { href: "https://www.tesda.gov.ph/", label: "jnews.tesda" },
] as const;

/** Job and employment news (owner, 29 Dec 2026): headlines that open at their source, and the government's own job pages. */
export async function JobNewsRow() {
  const [{ t, locale }, news] = await Promise.all([getT(), getJobNews()]);
  const time = news && new Date(news.readAt).toLocaleString(locale === "fil" ? "fil-PH" : "en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
  await connection(); // "3h ago" belongs to this visit, never to a stored page
  const now = nowMs();
  return (
    <section aria-labelledby="jnews-h" className="space-y-3 rounded-2xl border border-border bg-white p-4" data-home="job-news" data-count={news?.items.length ?? 0}>
      <div>
        <h2 id="jnews-h" className="flex items-center gap-2 text-lg font-bold text-brand-dark"><Newspaper size={20} className="shrink-0 text-accent-strong" aria-hidden /> {t("jnews.title")}</h2>
        <p className="text-sm text-muted-foreground">{t("jnews.sub")}</p>
      </div>
      {news ? (
        <ul className="flex snap-x gap-3 overflow-x-auto pb-2">
          {news.items.map((h) => (
            <li key={h.url} className="flex w-60 shrink-0 snap-start">
              <a href={h.url} target="_blank" rel="noopener noreferrer" className="group relative flex w-full flex-col overflow-hidden rounded-xl border border-border hover:border-brand">
                <span className="relative grid h-32 place-items-center bg-gradient-to-br from-brand-soft to-accent-soft text-brand">
                  <Newspaper size={36} strokeWidth={1.4} aria-hidden />
                  {h.image && <NewsPicture src={h.image} />}
                </span>
                <span className="flex flex-1 flex-col gap-1.5 p-3">
                  <span className={cn("w-fit rounded-full px-2 py-0.5 text-xs font-bold", TONE[h.kind])}>{t(`jnews.kind.${h.kind}`)}</span>
                  <span className="line-clamp-3 text-sm font-semibold text-foreground group-hover:text-brand">{h.title}</span>
                  <span className="mt-auto flex items-center gap-1 text-xs text-muted-foreground">
                    <span className="truncate">{h.source} · {timeAgo(h.at, now)}</span> <ExternalLink size={12} className="shrink-0" aria-hidden />
                    <span className="sr-only">{t("jnews.opens", { source: h.source })}</span>
                  </span>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : <p className="rounded-xl bg-muted p-4 text-sm text-muted-foreground">{t("jnews.none")}</p>}
      <div className="space-y-1 border-t border-border pt-3">
        <h3 className="text-sm font-bold text-brand-dark">{t("jnews.official")}</h3>
        <ul className="flex flex-wrap gap-x-4 text-sm font-semibold text-brand">
          {OFFICIAL.map(({ href, label }) => (
            <li key={href}><a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 hover:underline">{t(label)} <ExternalLink size={14} className="shrink-0" aria-hidden /></a></li>
          ))}
          <li><Link href="/jobs" className="inline-flex min-h-11 items-center gap-1 hover:underline"><BriefcaseBusiness size={14} aria-hidden /> {t("jnews.jobs")}</Link></li>
        </ul>
      </div>
      {time && <p className="text-xs text-muted-foreground" data-read-at={news!.readAt}>{t("jnews.updated", { time })}</p>}
    </section>
  );
}
