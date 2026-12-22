import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FINAL_RESULTS, cleanShareOffers, isShareLink, shareEvent } from "@/lib/share-earn";

// Share and earn (FLAME PH 0063, owner approved 22 Dec 2026): points only, completed orders, disputes take points back.
const en = JSON.parse(readFileSync("messages/en.json", "utf8")) as Record<string, string>;
const fil = JSON.parse(readFileSync("messages/fil.json", "utf8")) as Record<string, string>;
const sql = readFileSync("supabase/migrations/20261222000001_share_and_earn.sql", "utf8").replace(/--.*$/gm, "");

describe("share and earn", () => {
  it("accepts only FLAME PH's 10-character share codes", () => {
    expect(isShareLink("UBBXJ3HdbL")).toBe(true);
    for (const bad of ["", "short", "UBBXJ3HdbL1", "UBBXJ3Hdb-", "<script>aa", null, 12]) expect(isShareLink(bad)).toBe(false);
  });

  it("keeps only well-formed flameph.org offers, at most 3, and is off when FLAME PH can't be read", () => {
    expect(cleanShareOffers(null)).toEqual({ on: false, url: "https://www.flameph.org/account/rewards/share", offers: [] });
    const good = (i: number) => ({ id: `id${i}`, title: `Offer ${i}`, business: "Shop", visitPoints: 3, salePoints: 40, url: `https://www.flameph.org/account/rewards/share/id${i}` });
    const r = cleanShareOffers({ on: true, offers: [
      { ...good(0), url: "https://evil.example/account/rewards/share/x" },
      { ...good(1), url: "javascript:alert(1)" },
      { ...good(2), title: "" },
      { ...good(3), visitPoints: -5, salePoints: "9" },
      good(4), good(5), good(6),
    ] });
    expect(r.on).toBe(true);
    expect(r.offers.map((o) => o.id)).toEqual(["id3", "id4", "id5"]);
    expect(r.offers[0]).toMatchObject({ visitPoints: 0, salePoints: 0 });
  });

  it("sends a sale with the buyer's FLAME code, and a take-back without it", () => {
    const row = { order_id: "o1", link: "UBBXJ3HdbL", kind: "sale", completed_at: "2026-12-22T00:00:00Z" };
    expect(shareEvent(row, "sub1")).toEqual({ link: "UBBXJ3HdbL", order: "o1", sub: "sub1", completedAt: "2026-12-22T00:00:00Z" });
    expect(shareEvent({ ...row, kind: "void" }, "sub1")).toEqual({ link: "UBBXJ3HdbL", order: "o1", void: true });
    expect(FINAL_RESULTS).not.toContain("failed");
  });

  it("keeps the database side private and additive", () => {
    expect(sql).toMatch(/enable row level security/);
    expect(sql).toMatch(/revoke all on public\.share_order_links from anon, authenticated/);
    expect(sql).toMatch(/grant execute on function public\.share_sales_due\(\) to service_role/);
    expect(sql).toMatch(/grant execute on function public\.attach_share_link\(uuid, text\) to authenticated/);
    expect(sql).toMatch(/o\.status in \('disputed', 'cancelled'\)/);
    expect(sql).not.toMatch(/^drop /m); // the undo is a comment only
    expect(sql).not.toMatch(/affiliate_commissions|affiliate_links/);
  });

  it("has English and Filipino words, points only and no peso amounts", () => {
    const keys = ["eco.share_earn_live_title", "eco.share_earn_live_text", "eco.share_earn_visit", "eco.share_earn_sale", "eco.share_earn_share", "eco.share_earn_all"];
    for (const k of keys) {
      expect(en[k], k).toBeTruthy();
      expect(fil[k], k).toBeTruthy();
      expect(`${en[k]} ${fil[k]}`).not.toMatch(/₱|PHP|peso/i);
    }
    expect(en["eco.share_earn_live_text"]).toMatch(/not cash/);
    expect(en["eco.share_earn_live_text"]).toMatch(/14 days/);
  });
});
