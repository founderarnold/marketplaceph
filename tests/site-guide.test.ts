import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { FLAME_CHAPTER, NEGOSYODEPOT, NEGOSYODEPOT_BULK } from "@/components/home/site-guide";

// Which site is for you (owner, 21 Dec 2026): retail on MarketplacePH, bulk and B2B on NegosyoDepot.
const en = JSON.parse(readFileSync("messages/en.json", "utf8")) as Record<string, string>;
const fil = JSON.parse(readFileSync("messages/fil.json", "utf8")) as Record<string, string>;
const keys = Object.keys(en).filter((k) => k.startsWith("guide."));

describe("site guide on the home pages", () => {
  it("has English and Filipino words for every line", () => {
    expect(keys.length).toBeGreaterThanOrEqual(20);
    for (const k of keys) {
      expect(en[k], k).toBeTruthy();
      expect(fil[k], k).toBeTruthy();
    }
  });
  it("says MarketplacePH is for retail and sends bulk and B2B buyers to NegosyoDepot", () => {
    expect(en["guide.title"]).toMatch(/MarketplacePH/);
    expect(en["guide.compact_title"]).toMatch(/retail/);
    expect(en["guide.b2b_title"]).toMatch(/bulk/i);
    expect(en["guide.b2b_title"]).toMatch(/NegosyoDepot/);
    expect(NEGOSYODEPOT).toBe("https://www.negosyodepot.com/");
    expect(NEGOSYODEPOT_BULK).toBe("https://www.negosyodepot.com/#/requirements/new");
  });
  it("names the three FLAME PH roles as pre-qualifying, never as approved", () => {
    expect(en["guide.b2b_leader"]).toMatch(/pre-qualify/);
    expect(en["guide.b2b_leader"]).toMatch(/chapter builders, meetup venues or community leaders/);
    expect(en["guide.b2b_leader"]).toMatch(/reviews every application/);
    expect(`${en["guide.b2b_leader"]} ${fil["guide.b2b_leader"]}`).not.toMatch(/approved|guaranteed|aprubado/i);
    expect(FLAME_CHAPTER).toBe("https://www.flameph.org/get-involved/chapter-builder");
  });
  it("is shown on the visitor home and the signed-in Business Home", () => {
    expect(readFileSync("app/page.tsx", "utf8")).toMatch(/<SiteGuide t=\{t\} \/>/);
    expect(readFileSync("components/home/business-home.tsx", "utf8")).toMatch(/<SiteGuide t=\{t\} compact \/>/);
  });
});
