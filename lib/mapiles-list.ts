import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { hubCall, ssoEnabled } from "@/lib/flame-sso";
import { cleanMapilesList, whyNot, type MapilesAsk, type MapilesList, type MapilesWhy } from "@/lib/mapiles-list-data";
import { createAdminClient } from "@/lib/supabase/server";

export type MapilesAnswer = { list: MapilesList | null; why: MapilesWhy | null; down: boolean };
const no = (why: MapilesWhy) => { cacheLife({ stale: 30, revalidate: 30, expire: 60 }); return { list: null, why, down: false }; };
/** A list is kept at most 10 minutes; "no list" only one, so an approval or a sign-in shows soon. A failed call throws, so it is never kept as "no properties". */
async function load(ownerId: string, ask: MapilesAsk): Promise<MapilesAnswer> {
  "use cache";
  cacheTag(`mapiles-${ownerId}`);
  if (!ssoEnabled()) return no("off");
  // The seller's private FLAME PH code for this site, saved when they signed in with FLAME PH.
  const { data } = await createAdminClient().auth.admin.getUserById(ownerId);
  const sub = data?.user?.app_metadata?.flame_sub;
  if (typeof sub !== "string") return no("not_linked");
  const res = await hubCall<{ result?: string }>("/api/ecosystem/property-feed", "property-feed", { sub, ...ask }, 6000);
  if (!res) throw new Error("flameph.org did not answer");
  const list = cleanMapilesList(res);
  if (!list) return no(whyNot(res));
  cacheLife({ stale: 60, revalidate: 300, expire: 600 });
  return { list, why: null, down: false };
}

export const loadMapilesList = (ownerId: string, ask: MapilesAsk): Promise<MapilesAnswer> => load(ownerId, ask).catch(() => ({ list: null, why: null, down: true }));
