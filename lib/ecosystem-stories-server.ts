import "server-only";
import { cacheLife } from "next/cache";
import { loadSharedStories, type SharedStory } from "@/lib/ecosystem-stories";

// The Stories row was often missing (owner, 23 Dec 2026). Cause: with Cache Components a fetch is not cached, so every
// home page asked flameph.org again and gave up after 2.5 seconds; a slow or cold answer meant an empty row, and on the
// signed-in home the whole top (with "What's your next move?") waited for it. Now the list is kept here for 2 minutes
// and refreshed in the background, a failed read is never kept, and the top no longer waits for the stories.

async function cachedStories(): Promise<SharedStory[]> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 120, expire: 3600 });
  return loadSharedStories(4000); // throws on failure: nothing is cached and the next visit tries again
}

/** The shared stories, from this server's 2-minute copy. Never throws: an empty list if FLAME PH can't be reached. */
export async function fetchSharedStories(): Promise<SharedStory[]> {
  try {
    return await cachedStories();
  } catch {
    return [];
  }
}
