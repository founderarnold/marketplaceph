import "server-only";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { SSO_HUB } from "@/lib/flame-sso";

export type FlameIdentity = { sub: string; email: string; name: string | null; nonce: string; iat: number };

async function signInLocalUser(admin: SupabaseClient, session: SupabaseClient, userId: string) {
  const found = await admin.auth.admin.getUserById(userId);
  const email = found.data.user?.email;
  if (found.error || !email) return false;
  const link = await admin.auth.admin.generateLink({ type: "magiclink", email });
  const hash = link.data?.properties?.hashed_token;
  return !link.error && !!hash && !(await session.auth.verifyOtp({ token_hash: hash, type: "magiclink" })).error;
}

async function quarantine(admin: SupabaseClient, who: FlameIdentity, current: User | null, reason: string) {
  await admin.from("ecosystem_identity_conflicts").upsert({
    issuer: SSO_HUB, subject: who.sub, attempted_email: who.email.toLowerCase(),
    current_user_id: current?.id ?? null, reason_code: reason, status: "quarantined",
  }, { onConflict: "issuer,subject,status" });
}

/** A verified FLAME subject can sign in only to its existing local link, or to a newly consented link. */
export async function linkOrSignInBySubject(admin: SupabaseClient, session: SupabaseClient, who: FlameIdentity, current: User | null) {
  if (!/^[0-9a-f-]{36}$/i.test(who.sub) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(who.email)) return { ok: false, reason: "invalid_identity", userId: null as string | null };
  const table = admin.from("ecosystem_identity_links");
  const subjectLink = await table.select("user_id").eq("issuer", SSO_HUB).eq("subject", who.sub).maybeSingle();
  if (subjectLink.error) return { ok: false, reason: "identity_link_unavailable", userId: null as string | null };
  if (subjectLink.data) {
    const userId = subjectLink.data.user_id as string;
    if (current && current.id !== userId) {
      await quarantine(admin, who, current, "subject_already_linked");
      return { ok: false, reason: "identity_requires_review", userId: null as string | null };
    }
    const signedIn = await signInLocalUser(admin, session, userId);
    if (signedIn) await table.update({ last_seen_at: new Date().toISOString(), verified_email: who.email.toLowerCase() }).eq("issuer", SSO_HUB).eq("subject", who.sub);
    return { ok: signedIn, reason: signedIn ? "linked" : "local_signin_failed", userId: signedIn ? userId : null };
  }
  if (current) {
    const currentLink = await table.select("subject").eq("issuer", SSO_HUB).eq("user_id", current.id).maybeSingle();
    if (currentLink.error) return { ok: false, reason: "identity_link_unavailable", userId: null as string | null };
    if (currentLink.data || current.email?.toLowerCase() !== who.email.toLowerCase() || !current.email_confirmed_at) {
      await quarantine(admin, who, current, currentLink.data ? "local_user_already_linked" : "verified_email_mismatch");
      return { ok: false, reason: "identity_requires_review", userId: null as string | null };
    }
    const linked = await table.insert({ issuer: SSO_HUB, subject: who.sub, user_id: current.id, verified_email: who.email.toLowerCase() });
    return { ok: !linked.error, reason: linked.error ? "identity_link_failed" : "two_sided_link", userId: linked.error ? null : current.id };
  }
  const created = await admin.auth.admin.createUser({ email: who.email.toLowerCase(), email_confirm: true, user_metadata: who.name ? { full_name: who.name } : {} });
  if (created.error || !created.data.user) {
    await quarantine(admin, who, null, "email_collision_without_authenticated_link");
    return { ok: false, reason: "identity_requires_review", userId: null as string | null };
  }
  const userId = created.data.user.id;
  const linked = await table.insert({ issuer: SSO_HUB, subject: who.sub, user_id: userId, verified_email: who.email.toLowerCase() });
  if (linked.error) {
    await admin.auth.admin.deleteUser(userId);
    return { ok: false, reason: "identity_link_failed", userId: null as string | null };
  }
  const signedIn = await signInLocalUser(admin, session, userId);
  return { ok: signedIn, reason: signedIn ? "created" : "local_signin_failed", userId: signedIn ? userId : null };
}
