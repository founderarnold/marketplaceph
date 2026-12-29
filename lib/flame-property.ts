import "server-only";
import { cookies } from "next/headers";
import { PROPERTY_CODE, cleanFlameProperty, cleanFlameSeller, type FlameProperty, type FlameSeller } from "@/lib/flame-property-draft";
import { LINK_COOKIE, hubCall, readLink, ssoEnabled } from "@/lib/flame-sso";
import { createAdminClient } from "@/lib/supabase/server";

type No = { status: "sso_off" | "not_linked" | "not_partner" | "not_found" | "unreachable" };
export type FlamePropertyResult = { status: "ok"; property: FlameProperty; seller: FlameSeller | null } | No;
export type FlameSellerResult = { status: "ok"; seller: FlameSeller } | No;

/** Their store page asks flameph.org for the list with this code. Members who signed in before it was kept get it now. */
async function remember(userId: string, sub: string) {
  try {
    const admin = createAdminClient().auth.admin, { data } = await admin.getUserById(userId);
    if (data?.user && data.user.app_metadata?.flame_sub !== sub) await admin.updateUserById(userId, { app_metadata: { ...data.user.app_metadata, flame_sub: sub } });
  } catch (e) { console.error("flame-property: could not keep the FLAME PH code", e); } // the copy itself goes on
}

type Answer = { result?: string; property?: unknown; store?: unknown };
/**
 * Uses the existing signed server-to-server call with its own purpose and the member's pairwise id from their signed
 * FLAME PH link, so nobody can ask as someone else. flameph.org decides who is an admin or an accredited sales member.
 */
async function ask(userId: string, code: string, show?: boolean): Promise<{ status: "ok"; res: Answer } | No> {
  if (!ssoEnabled()) return { status: "sso_off" };
  const link = readLink((await cookies()).get(LINK_COOKIE)?.value);
  if (!link || link.uid !== userId) return { status: "not_linked" };
  const res = await hubCall<Answer>("/api/ecosystem/property", "property-share", { sub: link.sub, code, ...(show === undefined ? {} : { show }) }, 8000);
  if (res?.result === "not_partner" || res?.result === "not_found") return { status: res.result };
  if (res?.result !== "ok") return { status: "unreachable" };
  await remember(userId, link.sub);
  return { status: "ok", res };
}

/** One live property from flameph.org, and what it has on file about this seller. Read only. */
export async function flameProperty(userId: string, code: string): Promise<FlamePropertyResult> {
  if (!PROPERTY_CODE.test(code)) return { status: "not_found" };
  const a = await ask(userId, code);
  if (a.status !== "ok") return a;
  const property = cleanFlameProperty(a.res.property);
  return property ? { status: "ok", property, seller: cleanFlameSeller(a.res.store) } : { status: "unreachable" };
}

/** What flameph.org has on file about this seller, to set up their store. `show`: also puts the whole Mapiles list on it, or takes it off. */
export async function flameSeller(userId: string, show?: boolean): Promise<FlameSellerResult> {
  const a = await ask(userId, "", show);
  if (a.status !== "ok") return a;
  const seller = cleanFlameSeller(a.res.store);
  return seller ? { status: "ok", seller } : { status: "unreachable" };
}
