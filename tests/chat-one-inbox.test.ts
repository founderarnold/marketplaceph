// FLAME PH Chat, Phase 2: MarketplacePH chats listed in flameph.org/messages (one inbox). No message text is sent.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import fil from "@/messages/fil.json";
import { chatRow } from "@/lib/chat-inbox";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const ID = "11111111-2222-4333-8444-555566667777";
const APP = "aaaaaaaa-2222-4333-8444-555566667777";
const SUB = "0f8b2c1e-1111-4222-8333-444455556666";

describe("one inbox: the row FLAME PH shows", () => {
  it("shop chat: links to the chat page here, seller side marked as business", () => {
    const r = chatRow("shop", ID, { userId: "u", title: "Mango jam 250g", other: "Ana", business: true, pathId: ID }, SUB, 3, "2026-12-22T11:00:00Z");
    expect(r).toEqual({ sub: SUB, ref: `shop:${ID}`, kind: "shop", title: "Mango jam 250g", other: "Ana", path: `/messages/${ID}`, business: true, unread: 3, last_at: "2026-12-22T11:00:00.000Z" });
  });
  it("job chat: links to the application's chat page", () => {
    const r = chatRow("job", ID, { userId: "u", title: "Cashier", other: "Kape Co", business: false, pathId: APP }, SUB, 0, "2026-12-22T11:00:00Z");
    expect(r.path).toBe(`/jobs/messages/${APP}`);
    expect(r.ref).toBe(`job:${ID}`);
  });
  it("strips web addresses and markup that FLAME PH would refuse, and caps the count", () => {
    const r = chatRow("shop", ID, { userId: "u", title: "Sale www.evil.example <b>now</b>", other: "ana@mail.com", business: false, pathId: ID }, SUB, 5000, "2026-12-22T11:00:00Z");
    expect(r.title).not.toMatch(/www|<|>|\.example\b.*\.com/);
    expect(r.other).not.toMatch(/@|\.com/);
    expect(r.unread).toBe(999);
  });
});

describe("one inbox: wiring", () => {
  it("reports after a send or a read, only for people in the chat, never the message text", () => {
    // A plain POST since 23 Dec 2026, so the browser can send it with keepalive and it survives leaving the page.
    const action = read("app/api/chat/changed/route.ts");
    expect(action).toMatch(/from\("conversations"\)\.select\("id"\)\.eq\("id", id\)/); // the database's access rules decide
    expect(action).toMatch(/after\(\(\) => reportChat\(kind, id\)\)/);
    const server = read("lib/chat-inbox-server.ts");
    expect(server).toMatch(/hubCall\("\/api\/ecosystem\/chat-threads", "chat-thread"/);
    expect(server).toMatch(/select\("created_at"\)/);
    expect(server).not.toMatch(/select\("[^"]*body/);
    const chat = read("components/chat/chat-thread.tsx");
    expect(chat).toMatch(/tellFlameNow\(kind === "job" \? "job" : "shop", conversationId\)/);
  });
  it("counts on FLAME PH go down at once and stay right (owner, 23 Dec 2026)", () => {
    const chat = read("components/chat/chat-thread.tsx");
    expect(chat).toMatch(/fetch\("\/api\/chat\/changed", \{ method: "POST", keepalive: true/); // survives leaving the page
    expect(chat).toMatch(/\.then\(\(\) => tellFlame\.current\(true\)\)/); // a read is sent at once, not after 1.5 s
    expect(chat).toMatch(/window\.addEventListener\("pagehide", flush\)/); // a waiting send goes when the page is left
    const server = read("lib/chat-inbox-server.ts");
    expect(server).toMatch(/export async function syncMyChats\(userId: string, kind: ChatKind, ids: string\[\]\)/);
    expect(server).toMatch(/ids\.slice\(0, 20\)/);
    expect(server).toMatch(/onlyUser \? all\.filter\(\(s\) => s\.userId === onlyUser\) : all/); // only the member's own side
    expect(read("app/messages/page.tsx")).toMatch(/after\(\(\) => syncMyChats\(me, "shop", ids\)\)/);
    expect(read("app/jobs/messages/page.tsx")).toMatch(/after\(\(\) => syncMyChats\(me, "job", ids\)\)/);
    expect(read("app/actions/jobs-companion.ts")).toMatch(/after\(\(\) => reportChat\("job", threadId as string\)\)/);
  });
  it("messages page links to all chats on FLAME PH, in both languages", () => {
    expect(read("app/messages/page.tsx")).toMatch(/https:\/\/www\.flameph\.org\/messages/);
    for (const k of ["chat.all_on_flame", "chat.all_unread"]) {
      expect((en as Record<string, string>)[k]).toBeTruthy();
      expect((fil as Record<string, string>)[k]).toBeTruthy();
    }
  });
});
