// Phase 7 Step 10 (FLAME PH, 24 Dec 2026): "Message" and "Call" on FLAME PH next to a MarketplacePH chat. They open
// the FLAME PH chat with the same person, with the member's own FLAME PH sign-in. Plain logic (tests use it).
//
// A link carries only "marketplaceph" and this site's own chat id: the same "ref" this site already sends to the
// FLAME PH one-inbox list (lib/chat-inbox.ts). No names, no message text, no passes. FLAME PH lets only the two people
// in this chat through, and a Call link only gets the chat ready: the person taps Call there themselves.
// Calls never change orders, stock or payments here: nothing on this site changes when someone taps these.

export type FlameLinkKind = "shop" | "job";
export type LinkMode = "off" | "pilot" | "everyone";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function flameChatLink(hub: string, kind: FlameLinkKind, id: string, call = false): string {
  if (!UUID.test(id) || (kind !== "shop" && kind !== "job")) throw new Error("bad chat id");
  const base = new URL(hub);
  return `${base.protocol}//${base.host}/messages/link/marketplaceph/${encodeURIComponent(`${kind}:${id.toLowerCase()}`)}${call ? "?call=1" : ""}`;
}

/** Show the links only when FLAME PH has them switched on, and both people signed in here with FLAME PH. */
export function showFlameLinks(o: { mode: unknown; meOnFlame: boolean; otherOnFlame: boolean; blocked: boolean }): boolean {
  return (o.mode === "pilot" || o.mode === "everyone") && o.meOnFlame && o.otherOnFlame && !o.blocked;
}

export const FLAME_LINK_WORDS = {
  en: { title: "Also on FLAME PH", message: "Message on FLAME PH", call: "Call on FLAME PH", note: "Opens your FLAME PH chat with the same person. This chat and your orders stay here." },
  fil: { title: "Nasa FLAME PH din", message: "Mag-message sa FLAME PH", call: "Tumawag sa FLAME PH", note: "Bubuksan ang FLAME PH chat ninyo ng parehong tao. Nandito pa rin ang chat at mga order." },
} as const;
export const flameLinkLang = (chatLang: string | undefined) => (chatLang === "fil" || chatLang === "ceb" ? "fil" : "en");
