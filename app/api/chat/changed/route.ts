import { after, NextResponse } from "next/server";
import { z } from "zod";
import { reportChat } from "@/lib/chat-inbox-server";
import { createClient } from "@/lib/supabase/server";

/**
 * The chat screen says "this chat just changed" (a message sent, or read) so FLAME PH's one inbox shows the right
 * unread count (FLAME PH Chat, Phase 2). A plain POST, so the browser can send it with `keepalive` and it still arrives
 * when the member leaves the page right away, e.g. back to "All chats" on flameph.org (owner, 23 Dec 2026: the count
 * stayed up because that last call was lost). Checks the caller is in this chat (the database's own access rules
 * decide), answers at once, then tells FLAME PH.
 */
const Body = z.object({ kind: z.enum(["shop", "job"]), id: z.uuid() });
const answer = (status: number) => new NextResponse(null, { status, headers: { "cache-control": "no-store" } });

export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return answer(400);
  const { kind, id } = parsed.data;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return answer(401);
  const { data } = kind === "shop"
    ? await supabase.from("conversations").select("id").eq("id", id).maybeSingle()
    : await supabase.from("job_threads").select("id").eq("id", id).maybeSingle();
  if (!data) return answer(404);
  after(() => reportChat(kind, id));
  return answer(204);
}
