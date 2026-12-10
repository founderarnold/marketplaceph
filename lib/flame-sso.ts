import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";

export const SSO_CLIENT = "marketplaceph";
export const SSO_HUB = "flameph";
export const HUB_URL = "https://www.flameph.org";
export const SSO_COOKIE = "flame_sso";
export const AUTH_COOKIE = "__Host-flame_auth";

type Who = { sub: string; email: string; name: string | null; nonce: string; since: number; iat: number };

const secret = () => {
  const value = process.env.SSO_SECRET_MARKETPLACEPH ?? process.env.SSO_SECRET;
  return value && value.length >= 32 ? value : null;
};
export const ssoEnabled = () => secret() !== null;
export const randomToken = (bytes = 24) => randomBytes(bytes).toString("base64url");
const same = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export function checkState(cookie: string | undefined, state: string | null) {
  const [storedState, nonce] = (cookie ?? "").split(".");
  return storedState && nonce && state && same(storedState, state) ? { nonce } : null;
}
export const nonceMatches = (expected: string, supplied: unknown) => typeof supplied === "string" && same(expected, supplied);

export function signSiteCall(purpose: string, claims: Record<string, unknown> = {}, ttlSeconds = 120) {
  const key = secret();
  if (!key) return null;
  const now = Math.floor(Date.now() / 1000);
  const body = Buffer.from(JSON.stringify({ ...claims, iss: SSO_CLIENT, aud: SSO_HUB, typ: purpose, jti: randomToken(18), iat: now, exp: now + ttlSeconds })).toString("base64url");
  const signature = createHmac("sha256", key).update(`${purpose}.${body}`).digest("base64url");
  return `v1.${body}.${signature}`;
}

export async function hubCall<T>(path: string, purpose: string, claims: Record<string, unknown>, waitMs = 10_000): Promise<T | null> {
  const token = signSiteCall(purpose, claims);
  if (!token) return null;
  try {
    const response = await fetch(`${HUB_URL}${path}`, {
      method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ client: SSO_CLIENT, token }), cache: "no-store", signal: AbortSignal.timeout(waitMs),
    });
    return response.ok ? await response.json() as T : null;
  } catch { return null; }
}

async function signInLocalUser(admin: SupabaseClient, session: SupabaseClient, userId: string) {
  const found = await admin.auth.admin.getUserById(userId);
  const email = found.data.user?.email;
  if (found.error || !email) return false;
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const hash = link.data?.properties?.hashed_token;
  if (link.error || !hash) return false;
  return !(await session.auth.verifyOtp({ token_hash: hash, type: "magiclink" })).error;
}

async function quarantine(admin: SupabaseClient, who: Who, current: User | null, reason: string) {
  await admin.from("ecosystem_identity_conflicts").upsert({
    issuer: SSO_HUB, subject: who.sub, attempted_email: who.email.toLowerCase(),
    current_user_id: current?.id ?? null, reason_code: reason, status: "quarantined",
  }, { onConflict: "issuer,subject,status" });
}

export async function linkOrSignInBySubject(admin: SupabaseClient, session: SupabaseClient, who: Who, current: User | null) {
  if (!/^[0-9a-f-]{36}$/i.test(who.sub) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(who.email)) return { ok: false, reason: "invalid_identity" };
  const table = admin.from("ecosystem_identity_links");
  const subjectLink = await table.select("user_id,verified_email").eq("issuer", SSO_HUB).eq("subject", who.sub).maybeSingle();
  if (subjectLink.data) {
    if (current && current.id !== subjectLink.data.user_id) {
      await quarantine(admin, who, current, "subject_already_linked");
      return { ok: false, reason: "identity_requires_review" };
    }
    await table.update({ last_seen_at: new Date().toISOString(), verified_email: who.email.toLowerCase() }).eq("issuer", SSO_HUB).eq("subject", who.sub);
    return { ok: await signInLocalUser(admin, session, subjectLink.data.user_id), reason: "linked" };
  }
  if (current) {
    const currentLink = await table.select("subject").eq("issuer", SSO_HUB).eq("user_id", current.id).maybeSingle();
    if (currentLink.data || current.email?.toLowerCase() !== who.email.toLowerCase() || !current.email_confirmed_at) {
      await quarantine(admin, who, current, currentLink.data ? "local_user_already_linked" : "verified_email_mismatch");
      return { ok: false, reason: "identity_requires_review" };
    }
    const linked = await table.insert({ issuer: SSO_HUB, subject: who.sub, user_id: current.id, verified_email: who.email.toLowerCase() });
    return linked.error ? { ok: false, reason: "identity_link_failed" } : { ok: true, reason: "two_sided_link" };
  }
  const created = await admin.auth.admin.createUser({ email: who.email.toLowerCase(), email_confirm: true, user_metadata: who.name ? { full_name: who.name } : {} });
  if (created.error || !created.data.user) {
    await quarantine(admin, who, null, "email_collision_without_authenticated_link");
    return { ok: false, reason: "identity_requires_review" };
  }
  const linked = await table.insert({ issuer: SSO_HUB, subject: who.sub, user_id: created.data.user.id, verified_email: who.email.toLowerCase() });
  if (linked.error) {
    await admin.auth.admin.deleteUser(created.data.user.id);
    return { ok: false, reason: "identity_link_failed" };
  }
  return { ok: await signInLocalUser(admin, session, created.data.user.id), reason: "created" };
}

export type { Who };
