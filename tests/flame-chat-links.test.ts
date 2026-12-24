// FLAME PH Phase 7 Step 10: "Message" and "Call" on FLAME PH next to MarketplacePH chats.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { FLAME_LINK_WORDS, flameChatLink, flameLinkLang, showFlameLinks } from "@/lib/flame-chat-links";
import { chatRow } from "@/lib/chat-inbox";

const ID = "0f1e2d3c-4b5a-6978-8796-a5b4c3d2e1f0";
describe("FLAME PH chat links", () => {
  it("carry only the site and this site's own chat id: the same ref the one-inbox list already gets", () => {
    const ref = chatRow("shop", ID, { userId: "u", title: "t", other: "o", business: false, pathId: ID }, "sub", 0, new Date().toISOString()).ref;
    expect(flameChatLink("https://www.flameph.org", "shop", ID)).toBe(`https://www.flameph.org/messages/link/marketplaceph/${encodeURIComponent(ref)}`);
    expect(flameChatLink("https://www.flameph.org/x?y=1", "job", ID, true)).toBe(`https://www.flameph.org/messages/link/marketplaceph/job%3A${ID}?call=1`);
    expect(() => flameChatLink("https://www.flameph.org", "shop", "../admin")).toThrow();
  });
  it("show only when FLAME PH switched them on and both people use FLAME PH, never between blocked people", () => {
    const yes = { mode: "everyone", meOnFlame: true, otherOnFlame: true, blocked: false };
    expect(showFlameLinks(yes)).toBe(true);
    expect(showFlameLinks({ ...yes, mode: "pilot" })).toBe(true);
    expect(showFlameLinks({ ...yes, mode: "off" })).toBe(false);
    expect(showFlameLinks({ ...yes, mode: undefined })).toBe(false);
    expect(showFlameLinks({ ...yes, otherOnFlame: false })).toBe(false);
    expect(showFlameLinks({ ...yes, meOnFlame: false })).toBe(false);
    expect(showFlameLinks({ ...yes, blocked: true })).toBe(false);
  });
  it("English and Filipino words; never claim end-to-end encryption", () => {
    expect(FLAME_LINK_WORDS.en.call).toBe("Call on FLAME PH");
    expect(flameLinkLang("ceb")).toBe("fil");
    for (const w of [FLAME_LINK_WORDS.en, FLAME_LINK_WORDS.fil]) for (const v of Object.values(w)) expect(v).not.toMatch(/encrypt/i);
  });
  it("the chat pages show the links; tapping them changes nothing on this site (plain links, no orders touched)", () => {
    const card = readFileSync("components/FlameChatLinks.tsx", "utf8");
    expect(card).not.toMatch(/"use server"|from\("orders|from\("listings|\.insert\(|\.update\(/);
    expect(readFileSync("app/messages/[id]/page.tsx", "utf8")).toContain('<FlameChatLinks kind="shop"');
    expect(readFileSync("app/jobs/messages/[appId]/page.tsx", "utf8")).toContain('<FlameChatLinks kind="job"');
  });
});
