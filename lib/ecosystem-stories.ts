// Shared stories from FLAME PH (owner request, 20 Dec 2026). FLAME PH keeps member posts; when a member ticks
// "Also show on MarketplacePH.com" while posting on flameph.org, the post's photo or video shows in our Stories row.
// We only read FLAME PH's public, cached list: GET https://www.flameph.org/api/ecosystem/stories?site=marketplaceph.
// No MarketplacePH database. No server import here, so the tests can load it.

export const STORIES_SITE = "marketplaceph";
export const STORIES_API = `https://www.flameph.org/api/ecosystem/stories?site=${STORIES_SITE}`;
/** "Create story" and the photo button: flameph.org's New Post with MarketplacePH already ticked. */
export const CREATE_STORY_URL = `https://www.flameph.org/new-post?share=${STORIES_SITE}#post-photos`;

export type SharedStory = { id: string; name: string; avatar: string | null; picture: string | null; video: string | null; caption: string; url: string };

const https = (v: unknown): string | null => (typeof v === "string" && /^https:\/\/[^\s"'<>]+$/.test(v) ? v : null);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Keeps only well-formed stories (https links only, a picture or a video, a FLAME PH post link), at most 12. */
export function cleanStories(raw: unknown): SharedStory[] {
  const list = Array.isArray((raw as { stories?: unknown })?.stories) ? (raw as { stories: unknown[] }).stories : [];
  const out: SharedStory[] = [];
  for (const s of list) {
    const r = (s ?? {}) as Record<string, unknown>;
    const picture = https(r.picture), video = https(r.video), url = https(r.url);
    if (!(picture || video) || !url || !url.startsWith("https://www.flameph.org/")) continue;
    out.push({ id: text(r.id, 60) || url, name: text(r.name, 120) || "FLAME PH member", avatar: https(r.avatar), picture, video: picture ? null : video, caption: text(r.caption, 160), url });
    if (out.length >= 12) break;
  }
  return out;
}

/** Reads the shared stories on the server (cached 2 minutes). Never throws: an empty list if FLAME PH can't be reached. */
export async function fetchSharedStories(): Promise<SharedStory[]> {
  try {
    const r = await fetch(STORIES_API, { next: { revalidate: 120 }, signal: AbortSignal.timeout(2500) });
    return r.ok ? cleanStories(await r.json()) : [];
  } catch {
    return [];
  }
}
