import "server-only";
import { HUB_URL, ssoEnabled } from "@/lib/flame-sso";
import { createAdminClient } from "@/lib/supabase/server";
import type { LinkMode } from "@/lib/flame-chat-links";

/** FLAME PH's switch for these links (Admin > Chat launch > Quick inbox), read at most every 5 minutes. Off when unknown. */
export async function flameLinkSwitch(): Promise<{ links: LinkMode; calls: LinkMode }> {
  const off = { links: "off" as LinkMode, calls: "off" as LinkMode };
  if (!ssoEnabled()) return off;
  try {
    const r = await fetch(`${HUB_URL}/api/ecosystem/chat-links`, { next: { revalidate: 300 }, signal: AbortSignal.timeout(2500) });
    if (!r.ok) return off;
    const j = (await r.json()) as { links?: unknown; calls?: unknown };
    const mode = (v: unknown): LinkMode => (v === "pilot" || v === "everyone" ? v : "off");
    return { links: mode(j.links), calls: mode(j.calls) };
  } catch { return off; }
}

/** Whether each person signed in here with FLAME PH (only then FLAME PH knows them). Reads sign-in data only, never chats. */
export async function onFlame(userIds: string[]): Promise<boolean[]> {
  try {
    const admin = createAdminClient();
    return await Promise.all(userIds.map(async (id) => {
      const { data } = await admin.auth.admin.getUserById(id);
      return typeof (data?.user?.app_metadata as { flame_sub?: unknown } | undefined)?.flame_sub === "string";
    }));
  } catch { return userIds.map(() => false); }
}
