import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import en from "@/messages/en.json";
import { cleanDetails, fieldsFor } from "@/lib/industries";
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

const { cleanFlameProperty, cleanFlameSeller, fillStore, isFlamePhoto, listingDraft, newStore } = await import("@/lib/flame-property-draft");
const { flameProperty, flameSeller } = await import("@/lib/flame-property");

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
const COPY = "https://www.flameph.org/_next/image?url=https%3A%2F%2Fmapiles.ai%2Fuploads%2Fphotos%2Fhome-1.jfif&w=1024&q=75";
const store = {
  name: "Ana Sample", postedBy: "referral", province: "Pampanga", city: "Angeles City", mobile: "0917 000 0000", broker_name: "Dr. Sample Broker", prc_no: "0001234", dhsud_no: "D-9",
  company: "Mapiles Realty Corporate H", tagline: "Marketing Associate, accredited with Mapiles Realty Corporate H", about: "Ask me about a property.",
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
  it("shows Mapiles' photos through flameph.org's small copies, and nothing else", () => {
    expect(cleanFlameProperty({ ...raw, photoUrls: [COPY] })!.photoUrls).toEqual([COPY]);
    for (const bad of [COPY.replace("mapiles.ai", "evil.test"), COPY.replace("www.flameph.org", "evil.test"), COPY.replace("uploads", "admin"), COPY.replace("w=1024", "w=9999"), `${COPY}&x=1`, COPY.replace("home-1", "..%2F..%2Fx"), "", null]) expect(isFlamePhoto(bad)).toBe(false);
  });
  it("fills in the listing form: category, price, unit and place", () => {
    expect(draft()).toMatchObject({
      kind: "service", title: "Sample home", category_id: "id:real-estate-commercial--house-and-lot", price_type: "fixed", price_min: 7500000, unit: "property", moq: 1, stock_status: "in_stock",
      region_code: "R3", province_code: "PAM", city_code: "ANG", images: [`${MEDIA}a.jpg`], tiers: [],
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

describe("nothing is typed twice", () => {
  const seller = cleanFlameSeller(store)!;
  it("the listing says who posts it, the licensed broker, and that it is pre-selling", () => {
    const l = listingDraft(cleanFlameProperty({ ...raw, presell: true })!, cats, locations, seller);
    expect(l.details).toEqual({ offer: "presale", posted_by: "referral", broker_name: "Dr. Sample Broker", prc_no: "0001234" });
    const own = fieldsFor("real-estate-commercial--house-and-lot"), checked = cleanDetails(own, l.details);
    expect(checked.missing.map((f) => f.key)).toEqual(["lts_no"]);
    expect(cleanDetails(own, listingDraft(cleanFlameProperty(raw)!, cats, locations, seller).details)).toMatchObject({ missing: [], bad: [] });
  });
  it("Mapiles' own word for the property picks the category", () => {
    const c = (kind: string) => listingDraft(cleanFlameProperty({ ...raw, title: "Sample Residences", kind })!, cats, locations).category_id.replace("id:real-estate-commercial", "");
    expect(["House and lot", "Townhouse", "Condominium", "Lot"].map(c)).toEqual(["--house-and-lot", "--house-and-lot", "--condominiums", "--residential-lots"]);
  });
  it("never works without the licensed broker, and never calls someone a broker unless flameph.org says so", () => {
    expect(cleanFlameSeller({ ...store, prc_no: "" })).toBeNull();
    expect(cleanFlameSeller({ ...store, broker_name: null })).toBeNull();
    expect(cleanFlameSeller({ ...store, postedBy: "owner" })).toMatchObject({ postedBy: "referral", sellerType: "referral_partner" });
    expect(cleanFlameSeller({ ...store, postedBy: "salesperson" })!.sellerType).toBe("real_estate_salesperson");
    expect(cleanFlameSeller({ ...store, mobile: "javascript:1" })!.mobile).toBe("");
  });
  it("makes a finished store, without the mobile number", () => {
    const s = newStore(seller, locations);
    expect(s).toMatchObject({ name: "Ana Sample Real Estate", seller_type: "referral_partner", industry: "real-estate-commercial", region_code: "R3", province_code: "PAM", city_code: "ANG", details: { broker_name: "Dr. Sample Broker", prc_no: "0001234", dhsud_no: "D-9", company: "Mapiles Realty Corporate H" } });
    expect(JSON.stringify(s)).not.toContain("0917");
    expect(newStore({ ...seller, province: "", city: "" }, locations, { province: "Metro Manila", city: "Manila" }).city_code).toBe("MNL");
    expect(newStore({ ...seller, name: "" }, locations).name).toBe("My Real Estate Store");
  });
  it("fills only what a real estate store left empty, and never touches another kind of store", () => {
    const now = { industry: "real-estate-commercial", tagline: "My own words", description: null, details: { broker_name: "My broker", hours: "9 to 5" } };
    expect(fillStore(now, seller, false)).toEqual({ description: store.about, details: { broker_name: "My broker", hours: "9 to 5", prc_no: "0001234", company: "Mapiles Realty Corporate H", dhsud_no: "D-9" } });
    expect(fillStore({ ...now, industry: "food-beverages" }, seller, true)).toBeNull();
    expect(fillStore({ ...now, industry: null }, seller, false)).toBeNull();
    expect(fillStore({ ...now, industry: null }, seller, true)!.industry).toBe("real-estate-commercial");
    const full = { industry: "real-estate-commercial", tagline: "a", description: "b", details: { broker_name: "x", prc_no: "1", company: "c", dhsud_no: "d" } };
    expect(fillStore(full, seller, false)).toBeNull();
  });
});

describe("who may copy", () => {
  it("asks flameph.org with the signed-in member's own link; flameph.org decides who is accredited", async () => {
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
  it("asks for the store details alone with an empty code", async () => {
    answer = { result: "ok", store };
    expect(await flameSeller("user-1")).toMatchObject({ status: "ok", seller: { name: "Ana Sample", brokerName: "Dr. Sample Broker" } });
    expect(calls.at(-1)![2]).toEqual({ sub: "sub-1", code: "" });
    answer = { result: "ok" };
    expect(await flameSeller("user-1")).toEqual({ status: "unreachable" });
    expect((await flameSeller("user-2")).status).toBe("not_linked");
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
