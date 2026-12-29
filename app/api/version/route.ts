import { connection, NextResponse } from "next/server";

/** Which version of the site is live (the GitHub commit Vercel built), so open phones can load a newer one. */
export async function GET() {
  await connection(); // answered at request time, never frozen at build time
  return NextResponse.json({ sha: process.env.VERCEL_GIT_COMMIT_SHA || "dev" }, { headers: { "Cache-Control": "no-store" } });
}
