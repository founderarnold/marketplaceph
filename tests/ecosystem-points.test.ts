import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// One FLAME PH points system on all four sites (owner, 21 Dec 2026).
const en = JSON.parse(readFileSync("messages/en.json", "utf8")) as Record<string, string>;
const fil = JSON.parse(readFileSync("messages/fil.json", "utf8")) as Record<string, string>;
const keys = ["eco.points_title", "eco.points_text", "eco.points_cta", "eco.share_earn_title", "eco.share_earn_text"];

describe("ecosystem points note", () => {
  it("has English and Filipino words for every line", () => {
    for (const k of keys) {
      expect(en[k], k).toBeTruthy();
      expect(fil[k], k).toBeTruthy();
    }
  });
  it("names all four sites, says points work anywhere, and marks share and earn as coming soon", () => {
    expect(en["eco.points_text"]).toMatch(/FLAME PH, NegosyoDepot, MarketplacePH and Manager's Pizza/);
    expect(en["eco.points_text"]).toMatch(/anywhere in the ecosystem/);
    expect(en["eco.share_earn_title"]).toMatch(/coming soon/);
  });
  it("names the gem and metal levels with the points each needs", () => {
    expect(en["eco.points_text"]).toMatch(/Bronze \(start\), Silver \(50\), Gold \(100\), Platinum \(300\), Diamond \(750\) and Black Diamond \(1,500\)/);
    for (const k of keys) expect(`${en[k]} ${fil[k]}`).not.toMatch(/Spark|Kindle|Blaze|Torch|Beacon/);
  });
});
