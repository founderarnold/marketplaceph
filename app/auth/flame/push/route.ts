import { NextResponse, type NextRequest } from "next/server";
import { safeNext } from "@/lib/phone";

/** A local login proves one side; hub authorization proves the other before linking a stable subject. */
export async function GET(request: NextRequest) {
  const next = safeNext(request.nextUrl.searchParams.get("next"));
  return NextResponse.redirect(new URL(`/auth/flame/start?next=${encodeURIComponent(next)}`, request.nextUrl.origin));
}
