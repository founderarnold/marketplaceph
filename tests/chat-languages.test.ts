// FLAME PH Chat, Phase 6: chat words in English, Taglish and Bisaya, and the opt-in Translate button.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import fil from "@/messages/fil.json";
import words from "@/messages/chat-words.json";
import { keepSafe, makeLimiter, protectedRanges, putBack, translateText } from "@/lib/chat-translate";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const W = words as unknown as { en: Record<string, string>; fil: Record<string, string>; ceb: Record<string, string> };
const holes = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join();

/** A stand-in for Google: returns the HTML it got with the words changed, as Google does. */
const google = (change: (html: string) => string, from = "ceb") => (async (_url: string, init: RequestInit) => {
  const q = JSON.parse(String(init.body)).q as string;
  return new Response(JSON.stringify({ data: { translations: [{ translatedText: change(q), detectedSourceLanguage: from }] } }), { status: 200 });
}) as unknown as typeof fetch;

describe("the four sites share the same files", () => {
  it("chat-words.json and chat-translate.ts are byte-for-byte the same as in flameph-web2, managerspizza and negosyodepot", () => {
    const sha = (s: string) => createHash("sha256").update(s).digest("hex").slice(0, 12);
    expect(sha(read("messages/chat-words.json"))).toBe("fd80afe883ea");
    expect(sha(read("lib/chat-translate.ts"))).toBe("97b57241c432");
  });
});

describe("chat words (reused from MarketplacePH)", () => {
  it("has every MarketplacePH chat.* key, with the English unchanged", () => {
    const mine = Object.keys(en).filter((k) => k.startsWith("chat."));
    expect(mine.length).toBeGreaterThan(80);
    for (const k of mine) expect(W.en[k], k).toBe((en as Record<string, string>)[k]);
    for (const k of mine) expect(W.fil[k], k).toBeTruthy();
    // Filipino that wasn't made Taglish is MarketplacePH's own wording.
    expect(W.fil["chat.qr1"]).toBe((fil as Record<string, string>)["chat.qr1"]);
  });
  it("has the same keys and the same {placeholders} in English, Taglish and Bisaya", () => {
    const keys = Object.keys(W.en);
    expect(Object.keys(W.fil).sort()).toEqual([...keys].sort());
    expect(Object.keys(W.ceb).sort()).toEqual([...keys].sort());
    for (const k of keys) {
      expect(holes(W.fil[k]), k).toBe(holes(W.en[k]));
      expect(holes(W.ceb[k]), k).toBe(holes(W.en[k]));
      expect(W.ceb[k].trim(), k).not.toBe("");
    }
  });
  it("uses Taglish where people chat in Taglish", () => {
    expect(W.fil["chat.send"]).toBe("I-send");
    expect(W.fil["chat.seen"]).toBe("Seen");
    expect(W.ceb["chat.qr1"]).toBe("Naa pa ba ni?");
  });
});

describe("Translate keeps amounts, numbers, references and links", () => {
  const msg = "Pila ang 3 ka kahon? ₱1,500.50 ra? GCash 0917 123 4567, ref ORD-2026-0042. https://marketplaceph.com/x?a=1 sales@shop.ph @Ana_B";
  it("finds every protected piece", () => {
    const pieces = protectedRanges(msg).map(([a, b]) => msg.slice(a, b));
    expect(pieces).toEqual(["3", "₱1,500.50", "0917 123 4567", "ORD-2026-0042", "https://marketplaceph.com/x?a=1", "sales@shop.ph", "@Ana_B"]);
  });
  it("never sends them: only numbered markers go to Google", () => {
    const k = keepSafe(msg);
    const sent = k.text.replace(/\[\[\d+\]\]/g, "");
    for (const p of k.pieces) expect(sent).not.toContain(p);
    expect(sent).not.toMatch(/\d/);
    expect(k.text).toContain('<span translate="no" class="notranslate">[[1]]</span>');
  });
  it("puts them back exactly, and refuses a translation that lost, doubled or invented one", () => {
    const k = keepSafe(msg);
    expect(putBack(k.text.replace("Pila ang", "How much is"), k.pieces)).toContain("₱1,500.50 ra? GCash 0917 123 4567");
    expect(putBack(k.text.replace("[[2]]", ""), k.pieces)).toBeNull();
    expect(putBack(k.text.replace("[[2]]", "[[2]] [[2]]"), k.pieces)).toBeNull();
    expect(putBack(k.text + " 500", k.pieces)).toBeNull();
    expect(putBack(k.text.replace("[[3]]", "[[9]]"), k.pieces)).toBeNull();
  });
  it("translates through Google and shows the result with the kept pieces", async () => {
    const r = await translateText(msg, "en", "test-key", { fetchImpl: google((h) => h.replace("Pila ang", "How much for").replace("ka kahon", "boxes")) });
    expect(r).toMatchObject({ ok: true, from: "ceb", same: false });
    if (r.ok) for (const p of ["₱1,500.50", "0917 123 4567", "ORD-2026-0042", "https://marketplaceph.com/x?a=1"]) expect(r.text).toContain(p);
  });
  it("shows nothing when Google changed a number", async () => {
    const r = await translateText(msg, "en", "k", { fetchImpl: google((h) => h.replace('<span translate="no" class="notranslate">[[2]]</span>', "1500")) });
    expect(r).toEqual({ ok: false, code: "unsafe" });
  });
  it("is off without a key, and sends nothing for numbers-only text", async () => {
    expect(await translateText("Salamat", "en", undefined)).toEqual({ ok: false, code: "off" });
    let called = false;
    const spy = (async () => { called = true; return new Response("{}"); }) as unknown as typeof fetch;
    expect(await translateText("0917 123 4567", "en", "k", { fetchImpl: spy })).toMatchObject({ ok: true, same: true });
    expect(called).toBe(false);
  });
  it("stays fast on a long message (no runaway pattern)", () => {
    const t0 = Date.now();
    keepSafe("a".repeat(1990) + "1");
    keepSafe("a-".repeat(995) + "x");
    expect(Date.now() - t0).toBeLessThan(500);
  });
  it("limits how many translations one member asks for", () => {
    const ok = makeLimiter(3, 1000);
    expect([ok("a", 0), ok("a", 1), ok("a", 2), ok("a", 3), ok("b", 3), ok("a", 1500)]).toEqual([true, true, true, false, true, true]);
  });
});

describe("Translate on MarketplacePH", () => {
  const route = read("app/api/chat/translate/route.ts");
  it("reads the message as the signed-in member, never with the server key, and needs a yes", () => {
    expect(route).toMatch(/createClient\(\)/);
    expect(route).not.toMatch(/SERVICE_ROLE|createAdmin|service_role/i);
    expect(route).toMatch(/consent: z\.literal\(true\)/);
    expect(route).toMatch(/from\("messages"\)/);
    expect(route).not.toMatch(/from\("job_messages"\)/);
  });
  it("shows the button only in shop chats, under the other person's messages", () => {
    const thread = read("components/chat/chat-thread.tsx");
    expect(thread).toMatch(/translate && kind === "shop" && !mine && !gone/);
    const ui = read("components/chat/chat-language.tsx");
    // Nothing is sent before the member says yes (the first tap only opens the question).
    expect(ui).toMatch(/always \|\| readConsent\(\) \? void run\(\) : setView\(\{ s: "ask" \}\)/);
    expect(ui).toMatch(/min-h-12/);
  });
});
