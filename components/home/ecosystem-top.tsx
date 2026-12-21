import { EcosystemStories } from "@/components/home/ecosystem-stories";
import { fetchSharedStories } from "@/lib/ecosystem-stories";
import { getT } from "@/lib/i18n/server";

/** Server part of the home top: reads the shared stories (cached) and the words, then renders the client row. */
export async function EcosystemTop({ nextMoveHref, name = null }: { nextMoveHref: string; name?: string | null }) {
  const [{ t }, stories] = await Promise.all([getT(), fetchSharedStories()]);
  const labels = {
    nextMove: t("eco.next_move"), createStory: t("eco.create_story"), postPhoto: t("eco.post_photo"), empty: t("eco.stories_empty"),
    storiesLabel: t("eco.stories_label"), storyFrom: t("eco.story_from"), seePost: t("eco.see_post"), close: t("eco.close"),
    sharedNote: t("eco.shared_note"), profile: t("eco.profile"),
  };
  const initial = name?.trim() ? name.trim().charAt(0).toUpperCase() : null;
  return <EcosystemStories stories={stories} labels={labels} nextMoveHref={nextMoveHref} initial={initial} />;
}
