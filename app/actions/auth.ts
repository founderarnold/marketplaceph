"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { HUB_URL, SSO_COOKIE, hubCall, signSiteCall, ssoEnabled } from "@/lib/flame-sso";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export async function signOut() {
  const supabase = await createClient();
  const user = (await supabase.auth.getUser()).data.user;
  let subject: string | null = null;
  if (user) {
    const linked = await createAdminClient().from("ecosystem_identity_links").select("subject").eq("issuer", "flameph").eq("user_id", user.id).maybeSingle();
    subject = linked.data?.subject ?? null;
    if (subject) await hubCall("/api/sso/logout", "sso-logout", { sub: subject }, 4000);
  }
  await supabase.auth.signOut();
  if (!ssoEnabled()) redirect("/");
  // Stay logged out: no automatic sign-in from flameph.org until they sign in again, and log out there too.
  (await cookies()).set(SSO_COOKIE, "off", { maxAge: 60 * 60 * 24 * 30, path: "/", sameSite: "lax", secure: true, httpOnly: true });
  const token = signSiteCall("logout", subject ? { sub: subject } : {});
  redirect(`${HUB_URL}/sso/logout?client=marketplaceph&return=${encodeURIComponent("https://www.marketplaceph.com/")}${token ? `&t=${encodeURIComponent(token)}` : ""}`);
}
