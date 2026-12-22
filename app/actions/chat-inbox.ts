"use server";

import { after } from "next/server";
import { z } from "zod";
import { reportChat } from "@/lib/chat-inbox-server";
import { createClient } from "@/lib/supabase/server";

/**
 * Called by the chat screen after a message is sent or read (FLAME PH Chat, Phase 2, one inbox). Checks the caller is
 * in this chat (the database's own access rules decide), then tells FLAME PH after the answer has gone back, so the chat
 * never waits for it.
 */
export async function chatChanged(kind: "shop" | "job", id: string): Promise<void> {
  if ((kind !== "shop" && kind !== "job") || !z.uuid().safeParse(id).success) return;
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return;
  const { data } = kind === "shop"
    ? await supabase.from("conversations").select("id").eq("id", id).maybeSingle()
    : await supabase.from("job_threads").select("id").eq("id", id).maybeSingle();
  if (!data) return;
  after(() => reportChat(kind, id));
}
