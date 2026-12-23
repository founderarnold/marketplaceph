"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { LINK_COOKIE, hubCall, readLink } from "@/lib/flame-sso";
import { createClient } from "@/lib/supabase/server";

/**
 * A heart or a reply on a FLAME PH story, from this site (owner, 23 Dec 2026: interacting with stories here kept opening
 * flameph.org). This server signs the call with MarketplacePH's own key and sends it to flameph.org's server, which saves
 * it as the member's own FLAME PH reaction or chat message, with every FLAME PH rule (blocks, limits, blocked words).
 * Only for a member who is signed in here with their FLAME PH account (the signed link cookie says who they are there).
 * Answers "ok" or a short code the viewer turns into words; never message text.
 */
export type StoryActionResult = "ok" | "signin" | "flame" | "failed" | "blocked" | "slow_down" | "words" | "not_found" | "off";

const input = z.discriminatedUnion("action", [
  z.object({ action: z.literal("react"), post: z.uuid(), kind: z.enum(["like", "love", "helpful"]) }),
  z.object({ action: z.literal("unreact"), post: z.uuid() }),
  z.object({ action: z.literal("reply"), post: z.uuid(), text: z.string().trim().min(1).max(500) }),
]);

const CODES: Record<string, StoryActionResult> = {
  blocked: "blocked", message_rate_limit: "slow_down", new_conversation_limit: "slow_down", rate_limited: "slow_down",
  blocked_words: "words", not_found: "not_found", off: "off", unknown_member: "flame", not_active_member: "failed",
  moderator_mute: "failed", not_available: "failed",
};

export async function storyAction(raw: unknown): Promise<StoryActionResult> {
  const parsed = input.safeParse(raw);
  if (!parsed.success) return "failed";
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const uid = data?.claims?.sub as string | undefined;
  if (!uid) return "signin";
  const link = readLink((await cookies()).get(LINK_COOKIE)?.value);
  // Signed in here, but not with FLAME PH (or the link belongs to someone else): FLAME PH can't know who this is.
  if (!link || link.uid !== uid) return "flame";
  const answer = await hubCall<{ ok?: boolean; error?: string }>("/api/ecosystem/story-actions", "story-action", { sub: link.sub, ...parsed.data }, 8000);
  if (answer?.ok === true) return "ok";
  return CODES[answer?.error ?? ""] ?? "failed";
}
