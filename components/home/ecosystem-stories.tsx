"use client";

import { ImagePlus, Plus, User } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import "@/lib/story-viewer.js";
import { CREATE_STORY_URL, storyHandoff, type SharedStory, type StoryItem } from "@/lib/ecosystem-stories";

type Viewer = { open(o: Record<string, unknown>): boolean; seen(id: string): boolean; allSeen(ids: string[]): boolean };
const viewer = () => (typeof window === "undefined" ? null : (window as unknown as { FlameStoryViewer?: Viewer }).FlameStoryViewer ?? null);

type Labels = { nextMove: string; createStory: string; postPhoto: string; empty: string; storiesLabel: string; storyFrom: string; seePost: string; close: string; sharedNote: string; profile: string };

/**
 * Home top like flameph.org's (owner, 20 Dec 2026): "What's your next move?" with the member's picture and a photo
 * button, then Stories: Create story first, then FLAME PH posts their authors chose to also show on MarketplacePH.
 * Tapping a story opens it full screen (22 Dec 2026, lib/story-viewer.js, the same viewer as flameph.org): several
 * stories per member, sounds, and reactions or replies that open the story on flameph.org, where the member is signed in.
 */
export function EcosystemStories({ stories, labels, nextMoveHref, initial }: { stories: SharedStory[]; labels: Labels; nextMoveHref: string; initial: string | null }) {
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
  const me = initial
    ? <span className="grid h-full w-full place-items-center text-lg font-extrabold">{initial}</span>
    : <User size={22} aria-hidden />;
  const show = (n: number) => {
    const v = viewer();
    if (!v) return;
    const first = Math.max(0, stories[n].items.findIndex((i) => !v.seen(i.id)));
    const groups = stories.map((s) => ({ key: s.id, name: s.name, avatar: s.avatar, profileUrl: null, own: false, items: s.items }));
    v.open({ groups, group: n, item: first, mode: "partner", addUrl: CREATE_STORY_URL, onClose: refresh, handoff: (it: StoryItem, said: string) => storyHandoff(it, said) });
  };
  const card = "relative block h-48 w-28 shrink-0 snap-start overflow-hidden rounded-xl border border-border sm:h-56 sm:w-32";
  return (
    <div className="space-y-3" data-home="ecosystem-top">
      <section aria-label={labels.nextMove} className="flex items-center gap-2.5 rounded-2xl border border-border bg-white px-3 py-3">
        <Link href="/account" aria-label={labels.profile} className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-full bg-brand text-white">{me}</Link>
        <Link href={nextMoveHref} className="flex min-h-11 min-w-0 flex-1 items-center rounded-full border border-border bg-muted px-3.5 text-sm text-foreground/80 hover:bg-brand-soft">
          <span className="truncate">{labels.nextMove}</span>
        </Link>
        <a href={CREATE_STORY_URL} aria-label={labels.postPhoto} className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-success hover:bg-muted">
          <ImagePlus size={26} aria-hidden />
        </a>
      </section>

      <section aria-label={labels.storiesLabel} className="-mx-4 sm:mx-0">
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
          {stories.length === 0 && (
            <li className="flex h-48 w-44 shrink-0 items-center rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground sm:h-56">{labels.empty}</li>
          )}
        </ul>
      </section>

    </div>
  );
}
