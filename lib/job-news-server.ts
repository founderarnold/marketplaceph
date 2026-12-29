import "server-only";
import { cacheLife } from "next/cache";
import { JOB_NEWS_SOURCES, parseJobArticle, parseJobFeed, parseJobList, pickNews, type JobHeadline, type JobNewsSource } from "@/lib/job-news";

const UA = "Mozilla/5.0 (compatible; MarketplacePH news reader; +https://www.marketplaceph.com)";
const HOUR = 3600;

async function get(url: string, accept: string): Promise<string | null> {
  try {
    const res = await fetch(url, { headers: { "user-agent": UA, accept }, signal: AbortSignal.timeout(6000) });
    return res.ok ? (await res.text()).slice(0, 1_500_000) : null;
  } catch {
    return null;
  }
}

async function readSource(s: JobNewsSource): Promise<JobHeadline[]> {
  const body = await get(s.url, s.kind === "rss" ? "application/rss+xml, application/xml, text/xml" : "text/html");
  if (!body) return [];
  if (s.kind === "rss") return parseJobFeed(body, s);
  const links = parseJobList(body, s);
  const pages = await Promise.all(links.map((u) => get(u, "text/html")));
  return pages.flatMap((p, i) => (p ? [parseJobArticle(p, links[i], s.name)] : [])).filter((h): h is JobHeadline => h !== null);
}

export type JobNews = { items: JobHeadline[]; readAt: string };

/**
 * One copy shared by every server. The timer in vercel.json opens it every 4 hours, and a copy older than 3 hours 50
 * minutes is read again, so the news is never more than about 8 hours old. After 12 hours an old copy is dropped
 * (owner, 29 Dec 2026: "updated at least every 12 hours"). A failed read throws, so "no news" is never kept.
 */
async function loadJobNews(): Promise<JobNews> {
  "use cache: remote";
  cacheLife({ stale: 300, revalidate: 3 * HOUR + 3000, expire: 12 * HOUR });
  const items = pickNews((await Promise.all(JOB_NEWS_SOURCES.map(readSource))).flat());
  if (!items.length) throw new Error("No job news could be read");
  return { items, readAt: new Date().toISOString() };
}

let restUntil = 0;
/** The job news, or null when no source answered (asked again after five minutes, so pages never wait twice). */
export async function getJobNews(): Promise<JobNews | null> {
  if (Date.now() < restUntil) return null;
  try {
    return await loadJobNews();
  } catch {
    restUntil = Date.now() + 5 * 60_000;
    return null;
  }
}
