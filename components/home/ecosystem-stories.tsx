"use client";

import { Plus, User } from "lucide-react";
import { useEffect, useState } from "react";
import "@/lib/story-viewer.js";
import { storyAction, type StoryActionResult } from "@/app/actions/stories";
import { CREATE_STORY_URL, cleanStories, storyPostId, type SharedStory, type StoryItem } from "@/lib/ecosystem-stories";

type Viewer = { open(o: Record<string, unknown>): boolean; seen(id: string): boolean; allSeen(ids: string[]): boolean };
const viewer = () => (typeof window === "undefined" ? null : (window as unknown as { FlameStoryViewer?: Viewer }).FlameStoryViewer ?? null);

export type StoryLabels = {
  createStory: string; empty: string; storiesLabel: string; storyFrom: string; loading: string;
  signin: string; flame: string; failed: string; blocked: string; slowDown: string; words: string; gone: string; off: string; sent: string;
};

/**
 * The Stories row: Create story first, then FLAME PH posts their authors chose to also show on MarketplacePH.
 * Tapping a story opens it full screen (lib/story-viewer.js, the same viewer as flameph.org's).
 * Since 23 Dec 2026 a heart or a reply is saved right here (app/actions/stories.ts sends it to flameph.org's server),
 * the same as on flameph.org: no flameph.org screen pops up. If the server's first try found no stories (FLAME PH was
 * slow), the row asks once more from the page.
 */
export function EcosystemStories({ stories: first, labels, initial }: { stories: SharedStory[]; labels: StoryLabels; initial: string | null }) {
  const [stories, setStories] = useState(first);
  const [retrying, setRetrying] = useState(first.length === 0);
  const [seen, setSeen] = useState<Record<string, boolean>>({});
  const refresh = () => {
    const v = viewer();
    if (v) setSeen(Object.fromEntries(stories.map((s) => [s.id, v.allSeen(s.items.map((i) => i.id))])));
  };
  // Seen rings come from this device only, after the page has loaded.
  useEffect(() => {
    const id = requestAnimationFrame(refresh);
    return () => cancelAnimationFrame(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stories]);
  // The server found none: ask once more (FLAME PH may have been slow to answer just then).
  useEffect(() => {
    if (first.length) return;
    let live = true;
    fetch("/api/ecosystem-stories", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((j) => { if (live && j) setStories(cleanStories(j)); })
      .catch(() => {})
      .finally(() => { if (live) setRetrying(false); });
    return () => { live = false; };
  }, [first.length]);

  const say = (r: StoryActionResult): true | string => {
    if (r === "ok") return true;
    const words: Record<Exclude<StoryActionResult, "ok">, string> = {
      signin: labels.signin, flame: labels.flame, failed: labels.failed, blocked: labels.blocked, slow_down: labels.slowDown,
      words: labels.words, not_found: labels.gone, off: labels.off,
    };
    return words[r];
  };
  const me = initial
    ? <span className="grid h-full w-full place-items-center text-lg font-extrabold">{initial}</span>
    : <User size={22} aria-hidden />;
  const show = (n: number) => {
    const v = viewer();
    if (!v) return;
    const start = Math.max(0, stories[n].items.findIndex((i) => !v.seen(i.id)));
    const groups = stories.map((s) => ({ key: s.id, name: s.name, avatar: s.avatar, profileUrl: null, own: false, items: s.items }));
    v.open({
      groups, group: n, item: start, mode: "partner", addUrl: CREATE_STORY_URL, onClose: refresh,
      react: async (it: StoryItem, kind: string | null) => say(await storyAction(kind ? { action: "react", post: storyPostId(it), kind } : { action: "unreact", post: storyPostId(it) }).catch(() => "failed" as const)),
      reply: async (it: StoryItem, text: string) => say(await storyAction({ action: "reply", post: storyPostId(it), text }).catch(() => "failed" as const)),
      sentLabel: (name: string) => labels.sent.replace("{name}", name),
    });
  };
  const card = "relative block h-48 w-28 shrink-0 snap-start overflow-hidden rounded-xl border border-border sm:h-56 sm:w-32";
  return (
    <section aria-label={labels.storiesLabel} aria-busy={retrying || undefined} className="-mx-4 sm:mx-0" data-home="stories">
      <ul className="flex snap-x scroll-px-4 gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:px-0">
        <li>
          <a href={CREATE_STORY_URL} className={`${card} bg-white`} data-story="create">
            <span className="grid h-[68%] place-items-center bg-gradient-to-br from-brand-soft to-accent-soft">
              <span className="grid h-14 w-14 place-items-center overflow-hidden rounded-full bg-brand text-white">{me}</span>
            </span>
            <span aria-hidden className="absolute left-1/2 top-[68%] grid h-10 w-10 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-4 border-white bg-brand text-white"><Plus size={20} /></span>
            <span className="absolute inset-x-0 bottom-2 text-center text-[13px] font-bold text-brand-dark">{labels.createStory}</span>
          </a>
        </li>
        {stories.map((s, n) => {
          const last = s.items[s.items.length - 1] ?? s;
          return (
            <li key={s.id}>
              <button type="button" onClick={() => show(n)} aria-label={`${labels.storyFrom} ${s.name}${s.items.length > 1 ? ` (${s.items.length})` : ""}`} className={`${card} bg-black text-left`} data-story="member" data-seen={seen[s.id] ? "1" : undefined}>
                {last.picture
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={last.picture} alt="" loading="lazy" className="h-full w-full object-cover" />
                  : last.video && <video src={`${last.video}#t=0.5`} muted playsInline preload="metadata" aria-hidden className="h-full w-full object-cover" />}
                <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/70" />
                {s.items.length > 1 && <span aria-hidden className="absolute right-2 top-2 rounded-full bg-black/60 px-1.5 text-[11px] font-bold text-white">{s.items.length}</span>}
                <span aria-hidden className={`absolute left-2 top-2 grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-brand text-sm font-bold text-white ${seen[s.id] ? "ring-[3px] ring-white/70" : "ring-[3px] ring-[#ff6a00]"}`}>
                  {s.avatar
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={s.avatar} alt="" className="h-full w-full object-cover" />
                    : s.name.charAt(0).toUpperCase()}
                </span>
                <span aria-hidden className="absolute inset-x-2 bottom-2 line-clamp-2 text-[13px] font-bold leading-tight text-white">{s.name}</span>
              </button>
            </li>
          );
        })}
        {stories.length === 0 && retrying && [0, 1, 2].map((n) => <li key={n} aria-hidden className="h-48 w-28 shrink-0 animate-pulse rounded-xl bg-muted sm:h-56 sm:w-32" />)}
        {stories.length === 0 && !retrying && (
          <li className="flex h-48 w-44 shrink-0 items-center rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground sm:h-56">{labels.empty}</li>
        )}
      </ul>
    </section>
  );
}
