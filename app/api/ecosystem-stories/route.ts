import { NextResponse, connection } from "next/server";
import { fetchSharedStories } from "@/lib/ecosystem-stories-server";

/** The shared stories from this server's 2-minute copy, for a page whose first try found none (slow FLAME PH answer). */
export async function GET() {
  await connection(); // answered at request time, never frozen at build time
  const stories = await fetchSharedStories();
  return NextResponse.json({ stories }, { headers: { "Cache-Control": stories.length ? "public, max-age=60" : "no-store" } });
}
