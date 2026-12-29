import "server-only";
import type { ListingInput } from "@/app/actions/sell";
import type { Details } from "@/lib/industries";
import type { createClient } from "@/lib/supabase/server";
import type { Database } from "@/lib/supabase/database.types";

type Supabase = Awaited<ReturnType<typeof createClient>>;

function slugify(name: string) {
  const base = name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 50);
  return base.length >= 3 ? base : `store-${base}`.slice(0, 50);
}

/** Saves a new store under a free address made from its name. False when it could not be saved. */
export async function insertStore(supabase: Supabase, userId: string, row: Omit<Database["public"]["Tables"]["stores"]["Insert"], "owner_id" | "slug">): Promise<boolean> {
  const base = slugify(row.name);
  for (let attempt = 0; attempt < 5; attempt++) {
    const slug = attempt === 0 ? base : `${base}-${Math.random().toString(36).slice(2, 6)}`;
    const { error } = await supabase.from("stores").insert({ ...row, owner_id: userId, slug });
    if (!error) return true;
    if (error.code !== "23505") {
      console.error("insertStore: insert failed", error);
      return false; // only slug collisions are retried
    }
  }
  return false;
}

export type ListingRow = Omit<ListingInput, "details" | "condition"> & { condition: string; description: string | null };
/** Saves a new listing with its photos and price tiers. The caller has checked every value. */
export async function insertListing(supabase: Supabase, storeId: string, v: ListingRow, details: Details): Promise<{ id: string; error?: undefined } | { id?: undefined; error: string }> {
  const { data: listing, error } = await supabase
    .from("listings")
    .insert({
      store_id: storeId,
      category_id: v.category_id,
      kind: v.kind,
      title: v.title,
      description: v.description,
      price_type: v.price_type,
      price_min: v.price_type === "message" ? null : v.price_min,
      price_max: v.price_type === "range" ? v.price_max : null,
      unit: v.unit,
      moq: v.moq,
      stock_status: v.stock_status,
      condition: v.condition,
      quantity_on_hand: v.quantity_on_hand,
      region_code: v.region_code || null,
      province_code: v.province_code,
      city_code: v.city_code || null,
      details,
    })
    .select("id")
    .single();
  if (error || !listing) {
    if (error?.code === "P0003") return { error: "plan_limit" }; // listing cap for the member's FLAME tier
    if (error?.message.includes("cannot be listed")) return { error: error.message };
    if (error?.message.includes("limit")) return { error: "limit" };
    return { error: "failed" };
  }
  await supabase.from("listing_images").insert(v.images.map((path, position) => ({ listing_id: listing.id, path, position })));
  if (v.tiers.length) {
    await supabase.from("listing_price_tiers").insert(v.tiers.map((t) => ({ listing_id: listing.id, min_qty: t.min_qty, unit_price: t.unit_price })));
  }
  return { id: listing.id };
}
