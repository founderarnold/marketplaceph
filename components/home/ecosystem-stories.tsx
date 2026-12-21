"use client";

import { ImagePlus, Plus, User } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { CREATE_STORY_URL, type SharedStory } from "@/lib/ecosystem-stories";

type Labels = { nextMove: string; createStory: string; postPhoto: string; empty: string; storiesLabel: string; storyFrom: string; seePost: string; close: string; sharedNote: string; profile: string };

/**
 * Home top like flameph.org's (owner, 20 Dec 2026): "What's your next move?" with the member's picture and a photo
 * button, then Stories: Create story first, then FLAME PH posts their authors chose to also show on MarketplacePH.
 * Tapping a story opens a viewer with the caption and a link to the post on FLAME PH.
 */
export function EcosystemStories({ stories, labels, nextMoveHref, initial }: { stories: SharedStory[]; labels: Labels; nextMoveHref: string; initial: string | null }) {
  const [open, setOpen] = useState<SharedStory | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const from = useRef<HTMLButtonElement | null>(null);
  const me = initial
    ? <span className="grid h-full w-full place-items-center text-lg font-extrabold">{initial}</span>
    : <User size={22} aria-hidden />;
  const show = (s: SharedStory, b: HTMLButtonElement) => { from.current = b; setOpen(s); requestAnimationFrame(() => dialog.current?.showModal()); };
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
          {stories.map((s) => (
            <li key={s.id}>
              <button type="button" onClick={(e) => show(s, e.currentTarget)} aria-label={`${labels.storyFrom} ${s.name}`} className={`${card} bg-black text-left`} data-story="member">
                {s.picture
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={s.picture} alt="" loading="lazy" className="h-full w-full object-cover" />
                  : s.video && <video src={`${s.video}#t=0.5`} muted playsInline preload="metadata" aria-hidden className="h-full w-full object-cover" />}
                <span aria-hidden className="absolute inset-0 bg-gradient-to-b from-black/30 via-transparent to-black/70" />
                <span aria-hidden className="absolute left-2 top-2 grid h-9 w-9 place-items-center overflow-hidden rounded-full bg-brand text-sm font-bold text-white ring-[3px] ring-brand">
                  {s.avatar
                    // eslint-disable-next-line @next/next/no-img-element
                    ? <img src={s.avatar} alt="" className="h-full w-full object-cover" />
                    : s.name.charAt(0).toUpperCase()}
                </span>
                <span aria-hidden className="absolute inset-x-2 bottom-2 line-clamp-2 text-[13px] font-bold leading-tight text-white">{s.name}</span>
              </button>
            </li>
          ))}
          {stories.length === 0 && (
            <li className="flex h-48 w-44 shrink-0 items-center rounded-xl border border-dashed border-border p-3 text-sm text-muted-foreground sm:h-56">{labels.empty}</li>
          )}
        </ul>
      </section>

      <dialog ref={dialog} aria-labelledby="story-who" onClose={() => { setOpen(null); from.current?.focus(); }}
        onClick={(e) => { if (e.target === e.currentTarget) dialog.current?.close(); }}
        className="m-auto w-[min(440px,calc(100vw-24px))] max-h-[calc(100dvh-24px)] overflow-auto rounded-2xl bg-white p-0 text-foreground backdrop:bg-black/75">
        {open && (
          <>
            <div className="bg-black">
              {open.picture
                // eslint-disable-next-line @next/next/no-img-element
                ? <img src={open.picture} alt={open.caption ? `Photo: ${open.caption}` : `Photo from ${open.name}`} className="max-h-[60dvh] w-full object-contain" />
                : open.video && <video src={open.video} controls playsInline preload="metadata" className="max-h-[60dvh] w-full" />}
            </div>
            <div className="p-4">
              <p id="story-who" className="font-extrabold text-brand-dark">{open.name}</p>
              {open.caption && <p className="mt-1 text-[15px]">{open.caption}</p>}
              <p className="mt-1.5 text-xs text-muted-foreground">{labels.sharedNote}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={open.url} rel="noopener" className="inline-flex min-h-11 items-center rounded-full bg-brand px-5 font-bold text-white">{labels.seePost}</a>
                <button type="button" onClick={() => dialog.current?.close()} className="inline-flex min-h-11 items-center rounded-full border border-border px-5 font-bold">{labels.close}</button>
              </div>
            </div>
          </>
        )}
      </dialog>
    </div>
  );
}
