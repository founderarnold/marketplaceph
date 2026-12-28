import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import fil from "@/messages/fil.json";

vi.mock("server-only", () => ({}));
let cookie: string | undefined = "signed";
const calls: unknown[][] = [];
let answer: unknown = null;
vi.mock("next/headers", () => ({ cookies: async () => ({ get: () => (cookie ? { value: cookie } : undefined) }) }));
vi.mock("@/lib/flame-sso", () => ({
  LINK_COOKIE: "x", ssoEnabled: () => true, readLink: (v?: string) => (v ? { sub: "sub-1", uid: "user-1", since: 1, chk: 1 } : null),
  hubCall: async (...a: unknown[]) => { calls.push(a); return answer; },
}));

const { cleanFlameProperty, listingDraft } = await import("@/lib/flame-property-draft");
const { flameProperty } = await import("@/lib/flame-property");

const MEDIA = "https://ltkvrqaihkmpsdmcwhtg.supabase.co/storage/v1/object/public/media/property-photos/";
const raw = {
  code: "RE-0007", title: "Sample home", propertyType: "Residential property", offer: "sale", price: 7500000, province: "Pampanga", city: "Angeles City", description: "Sample text",
  photoUrls: [`${MEDIA}a.jpg`, "https://evil.test/a.jpg", `${MEDIA}../secret.jpg`, "http://insecure.test/x.jpg"], url: "https://www.flameph.org/real-estate-for-msmes/properties/RE-0007",
};
const cat = (slug: string) => ({ id: `id:${slug}`, slug, name_en: slug, name_fil: slug, icon: null, parent_id: null, tab: "services" as const, sort_order: 1 });
const cats = ["", "--house-and-lot", "--condominiums", "--residential-rentals", "--residential-lots", "--warehouses", "--retail-spaces", "--agricultural-land"].map((s) => cat(`real-estate-commercial${s}`));
const locations = {
  regions: [{ code: "R3", name: "Central Luzon", short_name: "R3" }, { code: "NCR", name: "NCR", short_name: "NCR" }],
  provinces: [{ code: "PAM", region_code: "R3", name: "Pampanga" }, { code: "TAR", region_code: "R3", name: "Tarlac" }],
  cities: [{ code: "ANG", region_code: "R3", province_code: "PAM", name: "City of Angeles" }, { code: "MNL", region_code: "NCR", province_code: null, name: "City of Manila" }],
};
const draft = (o = {}) => listingDraft(cleanFlameProperty({ ...raw, ...o })!, cats, locations);

describe("Copy a property from flameph.org to my storefront", () => {
  it("checks every field again, and takes photos only from flameph.org's own property folder", () => {
    const p = cleanFlameProperty(raw)!;
    expect(p.photoUrls).toEqual([`${MEDIA}a.jpg`]);
    for (const bad of [null, {}, { ...raw, code: "x" }, { ...raw, title: "" }, { ...raw, offer: "swap" }]) expect(cleanFlameProperty(bad)).toBeNull();
    expect(cleanFlameProperty({ ...raw, price: -1 })!.price).toBeNull();
    expect(cleanFlameProperty({ ...raw, title: "T".repeat(300), description: "d".repeat(9000) })).toMatchObject({ title: "T".repeat(120), description: "d".repeat(5000) });
  });
  it("fills in the listing form: category, price, unit and place", () => {
    expect(draft()).toMatchObject({
      kind: "service", title: "Sample home", category_id: "id:real-estate-commercial--house-and-lot", price_type: "fixed", price_min: 7500000, unit: "property", moq: 1, stock_status: "in_stock",
      region_code: "R3", province_code: "PAM", city_code: "ANG", images: [], tiers: [],
    });
  });
  it("picks the closest category", () => {
    const c = (o: object) => draft(o).category_id.replace("id:real-estate-commercial", "");
    expect(c({ title: "Studio condo unit" })).toBe("--condominiums");
    expect(c({ title: "Lot only, Sample Residences" })).toBe("--residential-lots");
    expect(c({ offer: "lease" })).toBe("--residential-rentals");
    expect(c({ propertyType: "Warehouse", offer: "lease" })).toBe("--warehouses");
    expect(c({ propertyType: "Agricultural property" })).toBe("--agricultural-land");
    expect(c({ propertyType: "Something new" })).toBe("");
  });
  it("rent is per month, and no price becomes Message for price", () => {
    expect(draft({ offer: "lease", price: 25000 })).toMatchObject({ unit: "month", price_min: 25000 });
    expect(draft({ price: null })).toMatchObject({ price_type: "message", price_min: null });
  });
  it("leaves an unknown place for the seller to choose, and finds Metro Manila cities", () => {
    expect(draft({ city: "Nowhere" })).toMatchObject({ region_code: "R3", province_code: "PAM", city_code: "" });
    expect(draft({ province: "Metro Manila", city: "Manila" })).toMatchObject({ region_code: "NCR", province_code: null, city_code: "MNL" });
  });
});

describe("who may copy", () => {
  it("asks flameph.org with the signed-in member's own link; flameph.org decides who is an approved partner", async () => {
    answer = { result: "ok", property: raw };
    expect((await flameProperty("user-1", "RE-0007")).status).toBe("ok");
    expect(calls.at(-1)!.slice(0, 3)).toEqual(["/api/ecosystem/property", "property-share", { sub: "sub-1", code: "RE-0007" }]);
    answer = { result: "not_partner" };
    expect(await flameProperty("user-1", "RE-0007")).toEqual({ status: "not_partner" });
    answer = { result: "not_found" };
    expect(await flameProperty("user-1", "RE-0007")).toEqual({ status: "not_found" });
    answer = null;
    expect(await flameProperty("user-1", "RE-0007")).toEqual({ status: "unreachable" });
  });
  it("another member's link, or none, is refused without asking", async () => {
    const n = calls.length;
    expect(await flameProperty("user-2", "RE-0007")).toEqual({ status: "not_linked" });
    cookie = undefined;
    expect(await flameProperty("user-1", "RE-0007")).toEqual({ status: "not_linked" });
    cookie = "signed";
    expect(await flameProperty("user-1", "../x")).toEqual({ status: "not_found" });
    expect(calls).toHaveLength(n);
  });
  it("the words exist in English and Filipino", () => {
    const keys = Object.keys(en).filter((k) => k.startsWith("fprop."));
    expect(keys.length).toBeGreaterThan(5);
    expect(Object.keys(fil).filter((k) => k.startsWith("fprop."))).toEqual(keys);
  });
  it("the browser may read flameph.org's photos, and real estate has no cart button", () => {
    const cfg = readFileSync(new URL("../next.config.ts", import.meta.url), "utf8");
    expect(cfg).toMatch(/`connect-src 'self' [^`]*https:\/\/ltkvrqaihkmpsdmcwhtg\.supabase\.co/);
    const page = readFileSync(new URL("../app/listing/[id]/page.tsx", import.meta.url), "utf8");
    expect(page).toMatch(/!isRealEstate\(l\.categories\?\.slug\)[^\n]*\(\s*\n?\s*<AddToCart/);
  });
});
