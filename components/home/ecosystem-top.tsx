import { ImagePlus, User } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { EcosystemStories } from "@/components/home/ecosystem-stories";
import { CREATE_STORY_URL } from "@/lib/ecosystem-stories";
import { fetchSharedStories } from "@/lib/ecosystem-stories-server";
import { getT } from "@/lib/i18n/server";

type T = Awaited<ReturnType<typeof getT>>["t"];

/**
 * Home top like flameph.org's: "What's your next move?" and the Stories row.
 * Since 23 Dec 2026 (owner: both were often missing) the next-move bar shows at once, and only the Stories row waits
 * for FLAME PH, behind a placeholder of the same size, so nothing jumps and nothing is ever blank.
 */
export async function EcosystemTop({ nextMoveHref, name = null }: { nextMoveHref: string; name?: string | null }) {
  const { t } = await getT();
  const initial = name?.trim() ? name.trim().charAt(0).toUpperCase() : null;
  const me = initial
    ? <span className="grid h-full w-full place-items-center text-lg font-extrabold">{initial}</span>
    : <User size={22} aria-hidden />;
  return (
    <div className="space-y-3" data-home="ecosystem-top">
      <section aria-label={t("eco.next_move")} data-home="next-move" className="flex items-center gap-2.5 rounded-2xl border border-border bg-white px-3 py-3">
        <Link href="/account" aria-label={t("eco.profile")} className="grid h-12 w-12 shrink-0 place-items-center overflow-hidden rounded-full bg-brand text-white">{me}</Link>
        <Link href={nextMoveHref} className="flex min-h-12 min-w-0 flex-1 items-center rounded-full border border-border bg-muted px-3.5 text-base text-foreground/80 hover:bg-brand-soft">
          <span className="truncate">{t("eco.next_move")}</span>
        </Link>
        <a href={CREATE_STORY_URL} aria-label={t("eco.post_photo")} className="grid h-12 w-12 shrink-0 place-items-center rounded-full text-success hover:bg-muted">
          <ImagePlus size={26} aria-hidden />
        </a>
      </section>
      <Suspense fallback={<StoriesPlaceholder t={t} />}>
        <StoriesRow t={t} initial={initial} />
      </Suspense>
    </div>
  );
}

async function StoriesRow({ t, initial }: { t: T; initial: string | null }) {
  const stories = await fetchSharedStories();
  return <EcosystemStories stories={stories} labels={storyLabels(t)} initial={initial} />;
}

function storyLabels(t: T) {
  return {
    createStory: t("eco.create_story"), empty: t("eco.stories_empty"), storiesLabel: t("eco.stories_label"), storyFrom: t("eco.story_from"),
    loading: t("eco.stories_loading"), signin: t("eco.story_signin"), flame: t("eco.story_flame"), failed: t("eco.story_failed"),
    blocked: t("eco.story_blocked"), slowDown: t("eco.story_slow_down"), words: t("eco.story_words"), gone: t("eco.story_gone"),
    off: t("eco.story_off"), sent: t("eco.story_sent"),
  };
}

/** Same size as the row, so the page doesn't jump when the stories arrive. */
function StoriesPlaceholder({ t }: { t: T }) {
  return (
    <section aria-label={t("eco.stories_label")} aria-busy="true" className="-mx-4 sm:mx-0" data-home="stories-loading">
      <ul className="flex gap-2 overflow-hidden px-4 pb-1 sm:px-0">
        {[0, 1, 2, 3].map((n) => <li key={n} className="h-48 w-28 shrink-0 animate-pulse rounded-xl bg-muted sm:h-56 sm:w-32" />)}
      </ul>
      <span className="sr-only">{t("eco.stories_loading")}</span>
    </section>
  );
}
