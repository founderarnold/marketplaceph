import { NextResponse, type NextRequest } from "next/server";
import { AUTH_COOKIE, HUB_URL, SSO_CLIENT, randomToken, ssoEnabled } from "@/lib/flame-sso";
import { safeNext } from "@/lib/phone";

export async function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  if (!ssoEnabled()) return NextResponse.redirect(new URL(next, req.nextUrl.origin));
  const state = randomToken(), nonce = randomToken();
  const back = new URL(next, req.nextUrl.origin).toString();
  const authorize = `/sso/authorize?client=${SSO_CLIENT}&return=${encodeURIComponent(back)}&state=${state}&nonce=${nonce}${req.nextUrl.searchParams.get("silent") === "1" ? "&silent=1" : ""}`;
  const target = req.nextUrl.searchParams.get("provider") === "facebook"
    ? `${HUB_URL}/login?auto=facebook&next=${encodeURIComponent(authorize)}` : `${HUB_URL}${authorize}`;
  const response = NextResponse.redirect(target, { headers: { "Cache-Control": "no-store" } });
  response.cookies.set(AUTH_COOKIE, `${state}.${nonce}`, { path: "/", secure: true, httpOnly: true, sameSite: "lax", maxAge: 900 });
  return response;
}

