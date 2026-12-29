// Job and employment news on the home pages (owner, 29 Dec 2026): headline, source, date and link only. We never copy
// the article; people open the source to read it. The picture is the one the publisher offers for link previews.
// Same way of reading as flameph.org's news (flameph-web2 src/lib/news-feeds.ts).

export type NewsKind = "hiring" | "gov" | "pay" | "ofw" | "work";
export type JobHeadline = { url: string; title: string; source: string; at: string; image: string | null; kind: NewsKind };

/** rss: a feed. page: a list page with no feed; `link` picks its article links, and each article's own tags are read. */
export type JobNewsSource = { name: string; url: string; kind: "rss" | "page"; link?: RegExp; all?: boolean };

/**
 * Checked live 29 Dec 2026. `all: true` = every story there is about work, so no word filter.
 * Left out because their sites turn automatic readers away: DOLE, Inquirer News, Manila Bulletin, PhilJobNet.
 * DOLE, DMW, CSC and TESDA news still arrives through the Philippine News Agency, the government's own newswire.
 */
export const JOB_NEWS_SOURCES: JobNewsSource[] = [
  { name: "Philippine News Agency", url: "https://www.pna.gov.ph/news/national", kind: "page", link: /^\/article\/[a-z0-9-]{8,200}$/ },
  { name: "Philippine News Agency", url: "https://www.pna.gov.ph/news/business", kind: "page", link: /^\/article\/[a-z0-9-]{8,200}$/ },
  { name: "Philippine News Agency", url: "https://www.pna.gov.ph/news/provincial", kind: "page", link: /^\/article\/[a-z0-9-]{8,200}$/ },
  { name: "Philippine News Agency", url: "https://www.pna.gov.ph/news/metro", kind: "page", link: /^\/article\/[a-z0-9-]{8,200}$/ },
  { name: "Daily Tribune", url: "https://tribune.net.ph/topic/dole", kind: "page", link: /^\/20\d\d\/\d\d\/\d\d\/[a-z0-9-]{8,200}$/ },
  { name: "BusinessWorld", url: "https://www.bworldonline.com/labor-and-management/feed/", kind: "rss", all: true },
  { name: "GMA News", url: "https://data.gmanetwork.com/gno/rss/news/feed.xml", kind: "rss" },
  { name: "GMA News", url: "https://data.gmanetwork.com/gno/rss/money/feed.xml", kind: "rss" },
  { name: "GMA News", url: "https://data.gmanetwork.com/gno/rss/pinoyabroad/dispatch/feed.xml", kind: "rss" },
];

/** News stays on the page for at most this many days. */
export const NEWS_DAYS = 21;

const JOB_WORDS = /\b(jobs?|job-?seekers?|hiring|hired|hires|recruit\w*|vacanc\w+|workers?|workforce|workplace|employ(?:ees?|ers?|ment|ed)|unemploy\w*|underemploy\w*|labou?r|dole|dmw|owwa|tesda|tupad|wages?|salar(?:y|ies)|13th[- ]month|careers?|ofws?|apprentice\w*|internships?|skills training|contractual\w*|endo|telecommut\w*|work from home)\b/i;
/** Work words in stories that are not job news: crime, war, child labor, accidents. */
const NOT_JOBS = /\b(killed|dead|dies|died|murder\w*|rape\w*|slain|shot|stabb\w*|shabu|drugs?|child labou?r|sex workers?|scandal|army|soldiers?|sundalo|giyera|mercenar\w*|(?:terror\w*|rebel|npa) recruit\w*|labor pains?|(?:health|rescue|aid|social|relief) workers? (?:hurt|injured|save\w*))\b/i;
export const isJobNews = (title: string) => JOB_WORDS.test(title) && !NOT_JOBS.test(title);

/** The label on a card, from the words of the headline. */
export function newsKind(title: string): NewsKind {
  // Fake or illegal recruiters are a warning, never an invitation to apply.
  if (/\b(illegal\w*|fake|bogus|scam\w*|traffick\w*|syndicate|peke\w*)\b/i.test(title)) return /\b(ofws?|dmw|abroad|overseas)\b/i.test(title) ? "ofw" : "work";
  if (/\b(job fairs?|hiring|hires|hired|recruit\w*|vacanc\w+|job openings?|job-?seekers?|on the spot)\b/i.test(title)) return "hiring";
  if (/\b(ofws?|dmw|owwa|overseas|migrant|abroad|saudi|repatriat\w*)\b/i.test(title)) return "ofw";
  if (/\b(wages?|salar(?:y|ies)|13th[- ]month|bonus\w*|incentives?|pay)\b/i.test(title)) return "pay";
  if (/\b(dole|tesda|csc|civil service|tupad|labor (?:department|secretary)|gov(?:ernment|['’]?t)?)\b/i.test(title)) return "gov";
  return "work";
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", ndash: "–", mdash: "—", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”", hellip: "…", ntilde: "ñ", Ntilde: "Ñ" };
const point = (n: number) => { try { return String.fromCodePoint(n); } catch { return ""; } };
export const decode = (t: string) => t
  .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
  .replace(/<[^>]+>/g, "")
  .replace(/&#(\d+);/g, (_, n) => point(Number(n)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => point(parseInt(n, 16)))
  .replace(/&([a-z]+);/gi, (m, n) => ENTITIES[n] ?? ENTITIES[n.toLowerCase()] ?? m)
  .replace(/\s+/g, " ").trim();

/** A picture address we will show: https only, not a logo or icon, at most 800 characters. */
export function safeImage(raw: string | null | undefined, base: string): string | null {
  if (!raw) return null;
  let u: URL;
  try { u = new URL(decode(raw), base); } catch { return null; }
  if (u.protocol === "http:") u.protocol = "https:";
  if (u.protocol !== "https:" || /(logo|favicon|icon|seal|masthead|placeholder|default[-_]?image|blank)\b/i.test(u.pathname)) return null;
  if (u.hostname === "pna.gov.ph") u.hostname = "www.pna.gov.ph"; // PNA's share pictures only open with www
  const href = u.toString();
  return href.length <= 800 ? href : null;
}

/** The article's date, or null when it has none, is too old, or is in the future. A guess would make old news look new. */
function dateOf(raw: string, now: number): string | null {
  const at = new Date(raw).getTime();
  if (Number.isNaN(at) || at > now + 3600_000 || now - at > NEWS_DAYS * 86400_000) return null;
  return new Date(at).toISOString();
}

/** Job headlines from one RSS feed. */
export function parseJobFeed(xml: string, s: JobNewsSource, now = Date.now()): JobHeadline[] {
  const tag = (b: string, name: string) => b.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"))?.[1] ?? "";
  return (xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? []).flatMap((b) => {
    const title = decode(tag(b, "title")).slice(0, 300), at = dateOf(decode(tag(b, "pubDate") || tag(b, "dc:date")), now);
    if (title.length < 8 || !at || !(s.all ? !NOT_JOBS.test(title) : isJobNews(title))) return [];
    let url: URL;
    try { url = new URL(decode(tag(b, "link")).replace(/^http:\/\//i, "https://")); } catch { return []; }
    if (url.protocol !== "https:") return [];
    const img = b.match(/<media:(?:content|thumbnail)[^>]+url=["']([^"']+)["']/i)?.[1] ?? b.match(/<img[^>]+src=["']([^"']+)["']/i)?.[1];
    return [{ url: url.toString().slice(0, 600), title, source: s.name, at, image: safeImage(img, url.toString()), kind: newsKind(title) }];
  });
}

/** Article links on a list page whose address reads like job news (the address holds the headline's words). */
export function parseJobList(html: string, s: JobNewsSource, max = 8): string[] {
  const out: string[] = [], host = new URL(s.url).hostname.replace(/^www\./, "");
  for (const m of html.matchAll(/href=["']([^"'#?]+)["']/gi)) {
    let u: URL;
    try { u = new URL(m[1], s.url); } catch { continue; }
    if (u.protocol !== "https:" || u.hostname.replace(/^www\./, "") !== host || !s.link?.test(u.pathname)) continue;
    if (!s.all && !isJobNews(u.pathname.split("/").at(-1)!.replace(/-/g, " "))) continue;
    if (!out.includes(u.toString())) out.push(u.toString());
    if (out.length >= max) break;
  }
  return out;
}

/** One article's headline, picture and date from its own tags. null when it has no title or no usable date. */
export function parseJobArticle(html: string, url: string, source: string, now = Date.now()): JobHeadline | null {
  const meta = (key: string) => {
    const m = html.match(new RegExp(`<meta[^>]+(?:property|name)=["']${key}["'][^>]*>`, "i"))?.[0].match(/content="([^"]*)"|content='([^']*)'/i);
    return m ? decode(m[1] ?? m[2] ?? "") : "";
  };
  const title = meta("og:title").slice(0, 300), at = dateOf(meta("article:published_time"), now);
  if (title.length < 8 || !at || NOT_JOBS.test(title)) return null;
  return { url: url.slice(0, 600), title, source, at, image: safeImage(meta("og:image") || meta("twitter:image"), url), kind: newsKind(title) };
}

const sameStory = (t: string) => t.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Newest first, each story once, and no more than `perSource` from one publisher so the row stays varied. */
export function pickNews(items: JobHeadline[], max = 12, perSource = 5): JobHeadline[] {
  const seen = new Set<string>(), count = new Map<string, number>(), out: JobHeadline[] = [];
  for (const h of [...items].sort((a, b) => b.at.localeCompare(a.at))) {
    const key = sameStory(h.title), n = count.get(h.source) ?? 0;
    if (seen.has(key) || seen.has(h.url) || n >= perSource) continue;
    seen.add(key).add(h.url); count.set(h.source, n + 1); out.push(h);
    if (out.length >= max) break;
  }
  return out;
}
