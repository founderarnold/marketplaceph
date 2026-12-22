// FLAME PH Chat, Phase 2 (one inbox): the short row flameph.org/messages shows for a MarketplacePH chat.
// Pure functions, no imports, so tests can run them directly.

export type ChatKind = "shop" | "job";
/** One person in a chat: what their row on FLAME PH says. `pathId` is the id in the chat's address here. */
export type ChatSide = { userId: string; title: string; other: string; business: boolean; pathId: string };

const clip = (v: string, max: number) => v.replace(/\s+/g, " ").trim().slice(0, max) || "Chat";
// FLAME PH refuses titles with web addresses or markup; strip them rather than lose the row.
const plain = (v: string, max: number) => clip(v.replace(/https?:\/\/\S+|www\.\S+|[<>@]/gi, " ").replace(/\.(com|org|net|ph|io|co)\b/gi, " "), max);

export function chatRow(kind: ChatKind, id: string, side: ChatSide, sub: string, unread: number, lastAt: string) {
  return {
    sub,
    ref: `${kind}:${id}`,
    kind,
    title: plain(side.title, 100),
    other: plain(side.other, 80),
    path: kind === "shop" ? `/messages/${side.pathId}` : `/jobs/messages/${side.pathId}`,
    business: side.business,
    unread: Math.max(0, Math.min(999, Math.floor(unread))),
    last_at: new Date(lastAt).toISOString(),
  };
}
