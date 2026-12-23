import { NextResponse } from "next/server";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { isChatLang, makeLimiter, translateText } from "@/lib/chat-translate";

// "Translate" on one message (FLAME PH Chat, Phase 6). Shop chats only: buyer and seller talking about an item.
// - The message is read as the signed-in member (row level security): a member can only translate a message they can
//   already read. The server (service role) key is never used here.
// - The member must have said yes on their device (consent: true). Nothing is saved: not the text, not the result.
// - Amounts, numbers, references, links and emails stay here (lib/chat-translate.ts).
// - Job chats (job_messages) are not business chats and are never sent.

const Body = z.object({ id: z.uuid(), target: z.string(), consent: z.literal(true) });
const limit = makeLimiter();
const no = (code: string, status: number) => NextResponse.json({ ok: false, code }, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return no("bad_request", 400);
  const { id, target } = parsed.data;
  if (!isChatLang(target)) return no("bad_request", 400);
  const key = process.env.GOOGLE_TRANSLATE_API_KEY;
  if (!key) return no("off", 503);

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const me = claims?.claims?.sub as string | undefined;
  if (!me) return no("signed_out", 401);
  // RLS: nothing comes back unless this member is the buyer or the store owner in that conversation.
  const db = supabase as unknown as SupabaseClient; // Phase 3 columns are not in the generated types
  const { data: m } = await db.from("messages").select("id, body, sender_id, removed_at, is_system").eq("id", id).maybeSingle();
  const row = m as { body: string | null; removed_at?: string | null; is_system?: boolean | null } | null;
  if (!row || row.removed_at || row.is_system || !row.body) return no("not_found", 404);
  if (!limit(me)) return no("limit", 429);

  const r = await translateText(row.body, target, key, { endpoint: process.env.NODE_ENV === "production" ? undefined : process.env.TRANSLATE_TEST_ENDPOINT });
  if (!r.ok) return no(r.code, r.code === "too_long" ? 413 : r.code === "unsafe" ? 422 : 502);
  return NextResponse.json(r, { headers: { "cache-control": "no-store" } });
}
