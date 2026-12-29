import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { JOB_TOPICS, MARKET_TOPICS, TIPS, daily, manilaDay, type Tip } from "@/lib/daily-tips";
import { firstNameOf } from "@/lib/first-name";
import { JOB_NEWS_SOURCES, isJobNews, newsKind, parseJobArticle, parseJobFeed, parseJobList, pickNews, type JobHeadline } from "@/lib/job-news";
import { capJobs, marketMix, takeTurns } from "@/lib/market-mix";
import type { ListingCardData } from "@/lib/domain";

// Owner, 29 Dec 2026: first name in the header, a livelier home, job news, daily tips.
const en = JSON.parse(readFileSync("messages/en.json", "utf8")) as Record<string, string>;
const fil = JSON.parse(readFileSync("messages/fil.json", "utf8")) as Record<string, string>;

describe("first name in the header", () => {
  it.each([
    ["Juan Dela Cruz", "Juan"], ["  maria   santos ", "Maria"], ["ARNOLD RELOVA", "Arnold"], ["Engr. Mark Reyes", "Mark"], ["Dela Cruz, Juan", "Juan"],
    ["Ana-Liza Cruz", "Ana-Liza"], ["JR Santos", "JR"], ["José Rizal", "José"], ["Juan Santos, Jr.", "Juan"], ["Dr.", "Dr."],
    ["", null], [null, null], ["juan@example.com", null], ["0917 123 4567", null],
  ])("%s -> %s", (from, to) => expect(firstNameOf(from)).toBe(to));
});

describe("job news", () => {
  const now = Date.parse("2026-12-29T12:00:00Z"), page = JOB_NEWS_SOURCES[0], feed = JOB_NEWS_SOURCES.find((s) => s.kind === "rss" && !s.all)!;
  it("keeps work stories and drops the rest", () => {
    for (const t of ["DOLE suspends termination of over 200 AirAsia workers", "Over 82,000 Filipinos hired on the spot at job fairs", "Ilocos Region wage hike takes effect", "World Bank OKs projects to boost jobs in PH"]) expect(isJobNews(t), t).toBe(true);
    for (const t of ["Peso hits record low", "Construction worker killed in Manila fire", "Metro Manila fireworks injuries rise", "Samal parents get grant to curb child labor"]) expect(isJobNews(t), t).toBe(false);
  });
  it("leaves out war recruitment and never labels illegal recruiters as hiring", () => {
    expect(isJobNews("Filipinos recruited into Russian army face food, clean water shortage")).toBe(false);
    expect(isJobNews("Hirap na dinadanas ng mga Pinoy na ni-recruit upang lumaban sa giyera para sa Russia, ipinakita")).toBe(false);
    expect(newsKind("Illegal recruiter arrested in Manila")).toBe("work");
    expect(newsKind("DMW warns vs fake hiring posts")).toBe("ofw");
  });
  it("labels hiring, pay, abroad and government news", () => {
    expect(newsKind("Job fair offers 5,000 openings")).toBe("hiring");
    expect(newsKind("Central Luzon workers to get P45 daily wage hike")).toBe("pay");
    expect(newsKind("Over 340 OFWs returning from Saudi Arabia")).toBe("ofw");
    expect(newsKind("DOLE tightens inspection of factories")).toBe("gov");
  });
  it("reads a feed: https links only, no old, undated or unrelated stories", () => {
    const item = (title: string, link: string, date: string, more = "") => `<item><title><![CDATA[${title}]]></title><link>${link}</link><pubDate>${date}</pubDate>${more}</item>`;
    const xml = `<rss>${item("DOLE: 13th month pay &amp; bonus rules", "http://x.ph/a", "Tue, 29 Dec 2026 09:00:00 +0800", '<description><![CDATA[<img src="https://x.ph/p.jpg"/>]]></description>')}
      ${item("Jobs news from long ago", "https://x.ph/b", "Tue, 29 Sep 2026 09:00:00 +0800")}${item("Jobs news with no date", "https://x.ph/c", "")}
      ${item("Peso falls again today", "https://x.ph/d", "Tue, 29 Dec 2026 09:00:00 +0800")}${item("Jobs script", "javascript:alert(1)", "Tue, 29 Dec 2026 09:00:00 +0800")}</rss>`;
    expect(parseJobFeed(xml, feed, now)).toEqual([{ url: "https://x.ph/a", title: "DOLE: 13th month pay & bonus rules", source: feed.name, at: "2026-12-29T01:00:00.000Z", image: "https://x.ph/p.jpg", kind: "pay" }]);
  });
  it("reads a list page: only this site's job stories, each once", () => {
    const html = `<a href="/article/dole-opens-job-fair-in-cebu">x</a><a href="/article/dole-opens-job-fair-in-cebu">again</a><a href="/article/new-bridge-opens-today">y</a><a href="https://evil.example/article/dole-hiring-now-today">z</a>`;
    expect(parseJobList(html, page)).toEqual(["https://www.pna.gov.ph/article/dole-opens-job-fair-in-cebu"]);
  });
  it("reads an article's own title, picture and date, and never guesses a date", () => {
    const html = (date: string) => `<meta property="og:title" content="DOLE&#39;s job fair"><meta property="og:image" content="https://pna.gov.ph/a.webp?w=1&amp;h=2">${date}`;
    expect(parseJobArticle(html('<meta property="article:published_time" content="2026-12-29T10:08:31Z">'), "https://p/a", "PNA", now)).toMatchObject({ title: "DOLE's job fair", image: "https://www.pna.gov.ph/a.webp?w=1&h=2", kind: "hiring" });
    expect(parseJobArticle(html(""), "https://p/a", "PNA", now)).toBeNull();
  });
  it("shows newest first, each story once, no publisher taking over", () => {
    const h = (title: string, source: string, d: number): JobHeadline => ({ url: `https://${source}/${title}`, title, source, at: `2026-12-${d}T00:00:00.000Z`, image: null, kind: "work" });
    const out = pickNews([h("a", "x", 20), h("b", "x", 21), h("c", "x", 22), h("C!", "y", 19), h("d", "y", 18)], 12, 2);
    expect(out.map((o) => o.title)).toEqual(["c", "b", "d"]);
  });
  it("is read again by a timer at least every 12 hours, behind the secret", () => {
    const crons = (JSON.parse(readFileSync("vercel.json", "utf8")) as { crons: { path: string; schedule: string }[] }).crons;
    expect(crons).toContainEqual({ path: "/api/cron/reminders", schedule: "0 1 * * *" });
    expect(crons).toContainEqual({ path: "/api/cron/job-news", schedule: "0 */4 * * *" });
    expect(readFileSync("app/api/cron/job-news/route.ts", "utf8")).toMatch(/CRON_SECRET[\s\S]*401/);
  });
});

describe("products and services on the home", () => {
  const cats = [{ id: "1", slug: "food", tab: "products" as const, parent_id: null }, { id: "2", slug: "coffee", tab: "products" as const, parent_id: "1" }, { id: "3", slug: "repair", tab: "services" as const, parent_id: null }];
  const l = (id: string, store: string, slug: string | null) => ({ id, stores: { id: store }, categories: slug ? { slug } : null }) as unknown as ListingCardData;
  it("gives every store a turn and splits products from services", () => {
    const { products, services } = marketMix([l("a1", "A", "food"), l("a2", "A", "coffee"), l("a3", "A", "food"), l("a4", "A", "food"), l("b1", "B", "food"), l("s1", "C", "repair"), l("n1", "D", null)], cats, 10);
    expect(products.map((p) => p.id)).toEqual(["a1", "b1", "n1", "a2", "a3"]);
    expect(services.map((p) => p.id)).toEqual(["s1"]);
  });
  it("stops at the asked number", () => expect(takeTurns([1, 2, 3], () => "x", 2)).toEqual([1, 2]));
  it("keeps at most three job posts in the network feed", () => {
    const { rows, hidden } = capJobs([..."jjjjj"].map(() => ({ kind: "job" })).concat({ kind: "listing" }));
    expect([rows.length, hidden, rows.at(-1)!.kind]).toEqual([4, 2, "listing"]);
  });
});

describe("daily tips", () => {
  const all = [...MARKET_TOPICS, ...JOB_TOPICS].flatMap((topic) => TIPS[topic]);
  it("has a week of cards per topic, with both languages and no repeated id", () => {
    for (const topic of [...MARKET_TOPICS, ...JOB_TOPICS]) expect(TIPS[topic].length, topic).toBeGreaterThanOrEqual(7);
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
    for (const x of all) for (const w of [x.title, x.body, x.question, x.link?.label]) if (w) { expect(w.en, x.id).toBeTruthy(); expect(w.fil, x.id).toBeTruthy(); }
    for (const x of TIPS.trivia) expect(x.question, x.id).toBeTruthy();
  });
  it("changes at midnight in Manila and shows every card in turn", () => {
    expect(manilaDay(Date.parse("2026-12-29T15:59:59Z")) + 1).toBe(manilaDay(Date.parse("2026-12-29T16:00:00Z")));
    const week = Array.from({ length: 7 }, (_, i) => daily("resume", 20_000 + i).id);
    expect(new Set(week).size).toBe(7);
  });
  it("links only to pages that exist here, or to https sites", () => {
    for (const { link, id } of all as Tip[]) if (link) expect(link.href.startsWith("https://") || existsSync(`app${link.href.split(/[?#]/)[0]}/page.tsx`), `${id} ${link.href}`).toBe(true);
  });
});

it("every new word is in English and Filipino", () => {
  const keys = Object.keys(en).filter((k) => /^(mix|jnews|tips|pulse)\./.test(k));
  expect(keys.length).toBeGreaterThan(40);
  for (const k of [...keys, "nav.account_of", "nav.me", "bh.jobs_more"]) { expect(en[k], k).toBeTruthy(); expect(fil[k], k).toBeTruthy(); }
});
