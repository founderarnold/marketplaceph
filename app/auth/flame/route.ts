import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, SSO_COOKIE, checkState, hubCall, linkOrSignInBySubject, nonceMatches, type Who } from "@/lib/flame-sso";
import { safeNext } from "@/lib/phone";
import { createAdminClient, createClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams, origin = request.nextUrl.origin;
  let next = "/";
  try { const value = new URL(sp.get("next") ?? "/", origin); if (value.origin === origin) next = safeNext(value.pathname + value.search); } catch {}
  const bound = checkState(request.cookies.get(AUTH_COOKIE)?.value, sp.get("state"));
  const code = sp.get("code");
  const who = bound && code ? await hubCall<Who>("/api/sso/token", "sso-token", { code }) : null;
  let result = { ok: false, reason: "invalid_callback" };
  if (who && bound && nonceMatches(bound.nonce, who.nonce)) {
    const session = await createClient();
    const current = (await session.auth.getUser()).data.user;
    result = await linkOrSignInBySubject(createAdminClient(), session, who, current);
  }
  const destination = result.ok ? `${origin}${next}` : `${origin}/login?error=${encodeURIComponent(result.reason)}`;
  const response = NextResponse.redirect(destination, { headers: { "Referrer-Policy": "no-referrer", "Cache-Control": "no-store" } });
  response.cookies.set(AUTH_COOKIE, "", { path: "/", secure: true, httpOnly: true, sameSite: "lax", maxAge: 0 });
  if (!result.ok) response.cookies.set(SSO_COOKIE, "checked", { maxAge: 60 * 60 * 6, path: "/", sameSite: "lax", secure: true, httpOnly: true });
  return response;
}
