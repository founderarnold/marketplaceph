"use server";

import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { getCategories, getLocations } from "@/lib/data";
import { flameProperty, flameSeller } from "@/lib/flame-property";
import { PHONE, listingDraft } from "@/lib/flame-property-draft";
import { cleanDetails, fieldsFor } from "@/lib/industries";
import { insertListing } from "@/lib/listing-save";
import { copiedListing, readyStore } from "@/lib/mapiles-copy";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";

// "Add to my MarketplacePH storefront" (owner, 29 Dec 2026): the store and the listing are made from what flameph.org
// already has. flameph.org decides who may do this (admins and accredited Mapiles sales members) on every call.

/** `why`: the reason as a text key (fprop.<why>). `said`: the words of the rule that stopped it. */
export type AddResult = { ok: true } | { ok: false; why: string; said?: string };

async function me() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  return { supabase, userId: data?.claims?.sub as string | undefined };
}
function refresh(slug: string, userId: string) {
  revalidateTag(`store-${slug}`, { expire: 0 });
  revalidateTag(`mapiles-${userId}`, { expire: 0 });
  revalidatePath(`/store/${slug}`);
  revalidatePath("/my/store");
  revalidatePath("/my/listings");
}

/** Adds one property to the member's own store, posted at once. Pressing it again never makes a second one. */
export async function addMapilesProperty(code: string): Promise<AddResult> {
  const { supabase, userId } = await me();
  if (!userId) return { ok: false, why: "not_linked" };
  const from = await flameProperty(userId, code);
  if (from.status !== "ok") return { ok: false, why: from.status };
  const { property, seller } = from;
  if (!seller) return { ok: false, why: "unreachable" };
  const store = await readyStore(supabase, userId, seller, property);
  if (!store) return { ok: false, why: "failed" };
  refresh(store.slug, userId);
  if (await copiedListing(supabase, store.id, property.code)) return { ok: true };

  const [categories, locations] = await Promise.all([getCategories(), getLocations()]);
  const draft = listingDraft(property, categories, locations, seller);
  if (!draft.region_code || !draft.category_id || !draft.images.length) return { ok: false, why: "incomplete" };
  const { details, missing, bad } = cleanDetails(fieldsFor(categories.find((c) => c.id === draft.category_id)!.slug), draft.details);
  // The License to Sell number of a pre-selling project is the only thing flameph.org doesn't have. The next screen asks for it.
  if (bad.length || missing.some((f) => f.key !== "lts_no")) return { ok: false, why: "incomplete" };
  const saved = await insertListing(supabase, store.id, draft, details);
  if (saved.error !== undefined) return saved.error.includes("cannot be listed") ? { ok: false, why: "blocked", said: saved.error } : { ok: false, why: saved.error };
  revalidateTag("listings", "max");
  return { ok: true };
}

/** Makes the store ready and puts the whole Mapiles list on it. */
export async function prepareMapilesStore(): Promise<AddResult> {
  const { supabase, userId } = await me();
  if (!userId) return { ok: false, why: "not_linked" };
  const from = await flameSeller(userId, true);
  if (from.status !== "ok") return { ok: false, why: from.status };
  const store = await readyStore(supabase, userId, from.seller);
  if (!store) return { ok: false, why: "failed" };
  refresh(store.slug, userId);
  return { ok: true };
}

/** Takes the whole Mapiles list off the member's own store. Listings they added themselves stay. */
export async function hideMapiles(): Promise<{ ok: boolean }> {
  const { supabase, userId } = await me();
  if (!userId || (await flameSeller(userId, false)).status !== "ok") return { ok: false };
  const { data } = await supabase.from("stores").select("slug").eq("owner_id", userId).limit(1).maybeSingle();
  if (data) refresh(data.slug, userId);
  return { ok: true };
}

/** The member chose to show their mobile number on their own store. */
export async function showMyNumber(phone: string): Promise<{ ok: boolean }> {
  const { supabase, userId } = await me();
  if (!userId || !PHONE.test(phone)) return { ok: false };
  const { data } = await supabase.from("stores").update({ contact_phone: phone }).eq("owner_id", userId).select("slug").maybeSingle();
  if (data) refresh(data.slug, userId);
  return { ok: !!data };
}

/** The License to Sell number of a pre-selling property, added after it was copied. */
export async function saveLicenseToSell(listingId: string, no: string): Promise<{ ok: boolean }> {
  const { supabase, userId } = await me();
  const number = no.trim().slice(0, 60);
  if (!userId || !z.uuid().safeParse(listingId).success || !/\d{3}/.test(number)) return { ok: false };
  const { data: l } = await supabase.from("listings").select("details, stores!inner ( owner_id )").eq("id", listingId).maybeSingle();
  if (!l || l.stores.owner_id !== userId) return { ok: false };
  const { data } = await supabase.from("listings").update({ details: { ...(l.details as Record<string, Json>), lts_no: number } }).eq("id", listingId).select("id");
  revalidateTag("listings", "max");
  revalidateTag(`listing-${listingId}`, { expire: 0 });
  return { ok: !!data?.length };
}
