import { HUB_URL } from "@/lib/flame-sso";
import { FLAME_LINK_WORDS, flameChatLink, flameLinkLang, showFlameLinks, type FlameLinkKind } from "@/lib/flame-chat-links";
import { flameLinkSwitch, onFlame } from "@/lib/flame-chat-links-server";

/** "Message on FLAME PH" and "Call on FLAME PH" for this chat (FLAME PH Phase 7 Step 10). Shows nothing when not possible. */
export async function FlameChatLinks({ kind, id, me, other, blocked, chatLang }: { kind: FlameLinkKind; id: string; me: string; other: string; blocked: boolean; chatLang?: string }) {
  const sw = await flameLinkSwitch();
  if (sw.links === "off" || blocked) return null;
  const [meOn, otherOn] = await onFlame([me, other]);
  if (!showFlameLinks({ mode: sw.links, meOnFlame: meOn, otherOnFlame: otherOn, blocked })) return null;
  const w = FLAME_LINK_WORDS[flameLinkLang(chatLang)];
  const btn = "inline-flex min-h-12 flex-1 items-center justify-center gap-1 rounded-xl px-3 text-sm font-semibold";
  return (
    <section aria-label={w.title} data-flame-links className="rounded-2xl border border-border bg-white p-3">
      <p className="text-sm font-bold text-brand-dark">{w.title}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        <a href={flameChatLink(HUB_URL, kind, id)} data-flame-message className={`${btn} border border-brand text-brand hover:bg-muted`}>💬 {w.message}</a>
        {sw.calls !== "off" && <a href={flameChatLink(HUB_URL, kind, id, true)} data-flame-call className={`${btn} bg-brand text-white hover:bg-brand-dark`}>📞 {w.call}</a>}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">{w.note}</p>
    </section>
  );
}
