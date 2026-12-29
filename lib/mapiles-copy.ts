import "server-only";
import type { Json } from "@/lib/supabase/database.types";
import type { FlameSeller } from "@/lib/flame-property-draft";
import { fillStore, newStore } from "@/lib/flame-property-draft";
import { getLocations } from "@/lib/data";
import { insertStore } from "@/lib/listing-save";
import type { createClient } from "@/lib/supabase/server";

type Supabase = Awaited<ReturnType<typeof createClient>>;

const STORE = "id, slug, name, industry, tagline, description, contact_phone, seller_type, details, listings ( id )";
export async function myStore(supabase: Supabase, userId: string) {
  const { data } = await supabase.from("stores").select(STORE).eq("owner_id", userId).limit(1).maybeSingle();
  return data ? { ...data, details: (data.details ?? {}) as Record<string, unknown> } : null;
}

/** The member's store: made from what flameph.org has on file when there is none, and only its empty real estate details filled in when there is one. */
export async function readyStore(supabase: Supabase, userId: string, seller: FlameSeller, near?: { province: string; city: string }) {
  const have = await myStore(supabase, userId);
  if (have) {
    const change = fillStore(have, seller, have.listings.length === 0);
    if (change) await supabase.from("stores").update({ ...change, ...(change.details ? { details: change.details as Json } : {}) } as { details?: Json }).eq("id", have.id);
    return have;
  }
  return (await insertStore(supabase, userId, newStore(seller, await getLocations(), near))) ? myStore(supabase, userId) : null;
}

/** The listing this member already made from that property. The text of a copied listing ends with the property's own link. */
export async function copiedListing(supabase: Supabase, storeId: string, code: string) {
  const { data } = await supabase.from("listings").select("id, title, status, description, price_type, price_min, price_max, unit, details, listing_images ( path, position )")
    .eq("store_id", storeId).neq("status", "removed").ilike("description", `%/properties/${code}%`).limit(20);
  return data?.find((l) => new RegExp(`/properties/${code}(?!\\d)`).test(l.description ?? "")) ?? null;
}
