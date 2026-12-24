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

/** The log line for a chat report to FLAME PH that did not fully arrive, or null when every chat was saved or up to date. */
export function chatReportProblem(refs: string[], res: { results?: { ref?: string; result?: string }[] } | null): string | null {
  if (!res) return `FLAME PH chat report failed: no answer (key missing, FLAME PH unreachable or refused) for ${refs.length} chat(s): ${refs.slice(0, 5).join(" ")}`;
  const bad = (res.results ?? []).filter((x) => x.result !== "saved" && x.result !== "unchanged");
  return bad.length ? `FLAME PH chat report not saved: ${bad.slice(0, 5).map((x) => `${x.ref}=${x.result}`).join(" ")}` : null;
}
