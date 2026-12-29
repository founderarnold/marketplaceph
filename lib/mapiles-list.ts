import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { hubCall, ssoEnabled } from "@/lib/flame-sso";
import { cleanMapilesList, type MapilesAsk, type MapilesList } from "@/lib/mapiles-list-data";
import { createAdminClient } from "@/lib/supabase/server";

/** Kept at most 10 minutes. A failed call throws, so it is never kept as "no properties". */
async function load(ownerId: string, ask: MapilesAsk): Promise<MapilesList | null> {
  "use cache";
  cacheLife({ stale: 60, revalidate: 300, expire: 600 });
  cacheTag(`mapiles-${ownerId}`);
  if (!ssoEnabled()) return null;
  // The seller's private FLAME PH code for this site, saved when they signed in with FLAME PH.
  const { data } = await createAdminClient().auth.admin.getUserById(ownerId);
  const sub = data?.user?.app_metadata?.flame_sub;
  if (typeof sub !== "string") return null;
  const res = await hubCall<{ result?: string }>("/api/ecosystem/property-feed", "property-feed", { sub, ...ask }, 6000);
  if (!res) throw new Error("flameph.org did not answer");
  return cleanMapilesList(res);
}

export type MapilesAnswer = { list: MapilesList | null; down: boolean };
export const loadMapilesList = (ownerId: string, ask: MapilesAsk): Promise<MapilesAnswer> => load(ownerId, ask).then((list) => ({ list, down: false }), () => ({ list: null, down: true }));
