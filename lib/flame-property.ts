import "server-only";
import { cookies } from "next/headers";
import { PROPERTY_CODE, cleanFlameProperty, type FlameProperty } from "@/lib/flame-property-draft";
import { LINK_COOKIE, hubCall, readLink, ssoEnabled } from "@/lib/flame-sso";

export type FlamePropertyResult = { status: "ok"; property: FlameProperty } | { status: "sso_off" | "not_linked" | "not_partner" | "not_found" | "unreachable" };

/**
 * One live property from flameph.org, for an approved Mapiles partner. Uses the existing signed server-to-server call with
 * its own purpose and the member's pairwise id from their signed FLAME PH link, so nobody can ask as someone else.
 * flameph.org decides who is an approved partner. Read only.
 */
export async function flameProperty(userId: string, code: string): Promise<FlamePropertyResult> {
  if (!PROPERTY_CODE.test(code)) return { status: "not_found" };
  if (!ssoEnabled()) return { status: "sso_off" };
  const link = readLink((await cookies()).get(LINK_COOKIE)?.value);
  if (!link || link.uid !== userId) return { status: "not_linked" };
  const res = await hubCall<{ result?: string; property?: unknown }>("/api/ecosystem/property", "property-share", { sub: link.sub, code }, 8000);
  if (res?.result === "not_partner" || res?.result === "not_found") return { status: res.result };
  const property = res?.result === "ok" ? cleanFlameProperty(res.property) : null;
  return property ? { status: "ok", property } : { status: "unreachable" };
}
