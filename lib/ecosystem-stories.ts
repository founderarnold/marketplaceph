// Shared stories from FLAME PH (owner request, 20 Dec 2026). FLAME PH keeps member posts; when a member ticks
// "Also show on MarketplacePH.com" while posting on flameph.org, the post's photo or video shows in our Stories row.
// We only read FLAME PH's public, cached list: GET https://www.flameph.org/api/ecosystem/stories?site=marketplaceph.
// No MarketplacePH database. No server import here, so the tests can load it.
// Full screen since 22 Dec 2026 (owner: "like Facebook's"): lib/story-viewer.js is an exact copy of
// flameph-web2/src/lib/story-viewer.js, so every FLAME PH site looks and works the same. Each member can have several
// stories (`items`) with FLAME PH's background sounds.
// Since 23 Dec 2026 (owner: stories must work like flameph.org's, with no flameph.org screen popping up) a heart or a
// reply is sent by this site's server to flameph.org's (app/actions/stories.ts); the member stays here.
// The list is cached on this server (lib/ecosystem-stories-server.ts) and a failed read is tried again from the page.

export const STORIES_SITE = "marketplaceph";
export const STORIES_API = `https://www.flameph.org/api/ecosystem/stories?site=${STORIES_SITE}`;
/** "Create story" and the photo button: flameph.org's New Post with MarketplacePH already ticked. */
export const CREATE_STORY_URL = `https://www.flameph.org/new-post?share=${STORIES_SITE}&story=1#post-photos`;

export type StoryItem = {
  id: string; picture: string | null; video: string | null; caption: string; postedAt: string | null; url: string; storyUrl: string;
  sound: { title: string; url: string } | null; mine: null;
};
export type SharedStory = { id: string; name: string; avatar: string | null; picture: string | null; video: string | null; caption: string; url: string; items: StoryItem[] };

const FLAME = "https://www.flameph.org/";

const https = (v: unknown): string | null => (typeof v === "string" && /^https:\/\/[^\s"'<>]+$/.test(v) ? v : null);
const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

/** One story: https links only, a picture or a video, links and sounds only on flameph.org. Null when not usable. */
function cleanItem(raw: unknown, fallbackId: string): StoryItem | null {
  const r = (raw ?? {}) as Record<string, unknown>;
  const picture = https(r.picture), video = https(r.video), url = https(r.url);
  if (!(picture || video) || !url || !url.startsWith(FLAME)) return null;
  const storyUrl = https(r.storyUrl);
  const snd = (r.sound ?? null) as Record<string, unknown> | null;
  const soundUrl = snd ? https(snd.url) : null;
  return {
    id: text(r.id, 80) || fallbackId, picture, video: picture ? null : video, caption: text(r.caption, 160),
    postedAt: typeof r.postedAt === "string" ? r.postedAt.slice(0, 40) : null, url,
    storyUrl: storyUrl && storyUrl.startsWith(FLAME) ? storyUrl : url,
    sound: soundUrl && soundUrl.startsWith(`${FLAME}sounds/`) ? { title: text(snd?.title, 60) || "Story sound", url: soundUrl } : null,
    mine: null,
  };
}

/** Keeps only well-formed stories (https links only, a picture or a video, a FLAME PH post link), at most 12 members. */
export function cleanStories(raw: unknown): SharedStory[] {
  const list = Array.isArray((raw as { stories?: unknown })?.stories) ? (raw as { stories: unknown[] }).stories : [];
  const out: SharedStory[] = [];
  for (const s of list) {
    const r = (s ?? {}) as Record<string, unknown>;
    const first = cleanItem(r, "");
    const id = text(r.id, 60) || first?.url || "";
    // Several stories per member since 22 Dec 2026; an older answer has just the one.
    const many = Array.isArray(r.items) ? r.items.slice(0, 10).map((it, n) => cleanItem(it, `${id}:${n}`)).filter((x): x is StoryItem => x !== null) : [];
    const items = many.length ? many : first ? [{ ...first, id: `${id}:0` }] : [];
    if (!items.length) continue;
    const cover = items[0];
    out.push({ id, name: text(r.name, 120) || "FLAME PH member", avatar: https(r.avatar), picture: cover.picture, video: cover.video, caption: cover.caption, url: cover.url, items });
    if (out.length >= 12) break;
  }
  return out;
}

/** Reactions and replies need the member's FLAME PH sign-in: the story on flameph.org, with a typed reply ready to send. */
export function storyHandoff(item: Pick<StoryItem, "storyUrl">, said = ""): string {
  const t = said.trim().slice(0, 500);
  return t ? `${item.storyUrl}${item.storyUrl.includes("?") ? "&" : "?"}say=${encodeURIComponent(t)}` : item.storyUrl;
}

/** The story's FLAME PH post: the part of its id before ":" (which photo of the post). */
export const storyPostId = (item: Pick<StoryItem, "id">) => item.id.split(":")[0];

/** One read of FLAME PH's list. Throws when FLAME PH can't be reached, so a failure is never kept as "no stories". */
export async function loadSharedStories(waitMs = 4000): Promise<SharedStory[]> {
  const r = await fetch(STORIES_API, { cache: "no-store", signal: AbortSignal.timeout(waitMs) });
  if (!r.ok) throw new Error(`stories ${r.status}`);
  return cleanStories(await r.json());
}
