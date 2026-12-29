// Properties from flameph.org in our own search and categories: found by everyday words, once each, and never crowding out the shops.
import { describe, expect, it } from "vitest";
import type { Cat } from "@/lib/categories";
import type { ListingCardData } from "@/lib/domain";
import { codeIn, mixPage, oncePerProperty, poolItems, priceMerge, searchPool, searchWords, type Copy } from "@/lib/property-cards";
import { parseSearchParams } from "@/lib/search";

const cat = (id: string, slug: string, parent_id: string | null = null) => ({ id, slug, name_en: slug, name_fil: slug, icon: null, parent_id, tab: "services", sort_order: 1 }) as Cat;
const cats = [cat("m", "real-estate-commercial"), cat("h", "real-estate-commercial--house-and-lot", "m"), cat("c", "real-estate-commercial--condominiums", "m"), cat("l", "real-estate-commercial--residential-lots", "m"), cat("o", "real-estate-commercial--offices", "m")];
const places = { regions: [{ code: "R3", name: "Central Luzon", short_name: "Region III" }], provinces: [{ code: "PAM", region_code: "R3", name: "Pampanga" }], cities: [{ code: "ANG", region_code: "R3", province_code: "PAM", name: "City of Angeles" }] };
const PHOTO = "https://www.flameph.org/_next/image?url=x&w=640&q=75";
const raw = (o = {}) => ({ code: "RE-0101", title: "Sample home in Pilot Village", offer: "sale", presell: false, price: 3000000, province: "Pampanga", city: "Angeles City", area: "Capaya", propertyType: "Residential property", kind: "House and lot", developer: "Apec Homes", bedrooms: "3", bathrooms: "2", floor: 60, lot: 100, photo: PHOTO, at: "2026-12-29", ...o });
const pool = (...items: object[]) => poolItems({ result: "ok", items }, cats, places);
const all = pool(raw(), raw({ code: "RE-0102", title: "Tower A studio", kind: "Condominium", presell: true, price: 2000000, bedrooms: "1" }), raw({ code: "RE-0103", title: "Corner space", kind: "Office", propertyType: "Office", offer: "lease", price: null, bedrooms: undefined }));
const find = (sp: Record<string, string>, ids: string[] | null = null) => searchPool(all, parseSearchParams(sp), ids).map((p) => p.card.id);

describe("properties in search", () => {
  it("gives each property its category, place and page on flameph.org, and drops what it can't trust", () => {
    expect(all.map((p) => [p.category_id, p.city, p.details.offer])).toEqual([["h", "ANG", "sale"], ["c", "ANG", "presale"], ["o", "ANG", "lease"]]);
    expect(all[0].card).toMatchObject({ href: "https://www.flameph.org/real-estate-for-msmes/properties/RE-0101", price_min: 3000000, stores: { name: "Mapiles Realty Corporate H" } });
    expect(pool(raw({ code: "x" }), raw({ title: "" }), raw({ offer: "gift" }), raw(), raw())).toHaveLength(1);
    expect(pool(raw({ photo: "javascript:1" }))[0].card.listing_images).toEqual([]);
    for (const x of [null, {}, { result: "off" }, { result: "ok", items: "x" }]) expect(poolItems(x, cats, places)).toEqual([]);
  });
  it("finds them with everyday words in English and Filipino, and not with half words", () => {
    expect(find({ q: "house in Angeles" })).toEqual(["RE-0101", "RE-0102"]);
    expect(find({ q: "condos for sale" })).toEqual(["RE-0102"]);
    expect(find({ q: "pre-selling" })).toEqual(["RE-0102"]);
    expect(find({ q: "opisina rent" })).toEqual(["RE-0103"]);
    expect(find({ q: "3 bedrooms" })).toEqual(["RE-0101"]);
    expect(find({ q: "apec" })).toHaveLength(3);
    expect(find({ q: "RE-0103" })).toEqual(["RE-0103"]);
    expect(find({ q: "ilot" })).toEqual([]);
    expect(find({ q: "rice cooker" })).toEqual([]);
    expect(find({ q: "for the" })).toEqual([]);
    expect(searchWords("Real Estate")).toEqual(["property"]);
  });
  it("follows the category, place, price and detail choices", () => {
    expect(find({ category: "real-estate-commercial--condominiums" }, ["c"])).toEqual(["RE-0102"]);
    expect(find({ category: "nope" }, null)).toEqual([]);
    expect(find({ max: "2500000" })).toEqual(["RE-0102"]);
    expect(find({ category: "real-estate-commercial", d_bedrooms: "2" }, ["m", "h", "c", "l", "o"])).toEqual(["RE-0101"]);
    expect(find({ condition: "used" })).toEqual([]);
    expect(find({ verified: "1" })).toEqual([]);
    expect(find({ sort: "price_asc" })).toEqual(["RE-0102", "RE-0101", "RE-0103"]);
    expect(find({ sort: "price_desc" })).toEqual(["RE-0101", "RE-0102", "RE-0103"]);
  });
});

const copy = (id: string, code: string | null, o = {}): Copy => ({
  card: { id, title: `Home by ${id}`, price_min: 3100000, categories: { slug: cats[1].slug }, stores: { name: id }, psgc_cities: { name: "Angeles" } } as ListingCardData, category_id: "h", region: "R3", province: "PAM", city: "ANG", price: 3100000,
  sellerType: "referral_partner", verification: 0, details: { offer: "sale" }, province_name: "Pampanga", description: code ? `Text\nFull details: https://www.flameph.org/real-estate-for-msmes/properties/${code}?ref=1` : "www.flameph.org/real-estate-for-msmes/properties/RE-9", ...o,
});
describe("the same property on many stores", () => {
  it("shows once, and the sellers take turns", () => {
    const copies = [copy("ana", "RE-0101"), copy("ben", "RE-0101"), copy("cy", "RE-0101")];
    const shown = [0, 1, 2, 3].map((d) => oncePerProperty(all, copies, d).map((p) => p.card.id));
    for (const s of shown) { expect(s).toHaveLength(3); expect(s.slice(1)).toEqual(["RE-0102", "RE-0103"]); }
    expect(new Set(shown.map((s) => s[0]))).toEqual(new Set(["ana", "ben", "cy"]));
    expect(shown[3][0]).toBe(shown[0][0]);
  });
  it("never loses a listing: a property that left flameph.org or a broken link still shows the seller's own", () => {
    expect(oncePerProperty(all, [copy("dan", "RE-0999"), copy("eve", null)], 5).map((p) => p.card.id)).toEqual(["RE-0101", "RE-0102", "RE-0103", "dan", "eve"]);
    expect(codeIn("a www.flameph.org/real-estate-for-msmes/properties/RE-0101 b")).toBe("RE-0101");
    expect(codeIn(null)).toBeNull();
  });
});

describe("one page of both", () => {
  it("shows every listing and every property exactly once over all pages, in order", () => {
    for (const [l, p] of [[33, 924], [0, 30], [40, 0], [2, 50], [100, 3], [3, 1], [0, 0]]) {
      const seen = Array.from({ length: Math.ceil((l + p) / 24) + 1 }, (_, i) => mixPage(i + 1, 24, l, p)).flat();
      for (const [kind, n] of [["listing", l], ["property", p]] as const) expect(seen.filter((x) => x.kind === kind).map((x) => x.at)).toEqual(Array.from({ length: n }, (_, i) => i));
    }
    const first = mixPage(1, 24, 33, 924);
    expect(first.filter((x) => x.kind === "property")).toHaveLength(6);
    expect(first[0].kind).toBe("listing");
  });
  it("puts both in price order, without a price last", () => {
    const l = [1, 5, null].map((n, i) => ({ id: `l${i}`, price_min: n }) as ListingCardData), props = [2, 9].map((n) => ({ ...all[0], card: { ...all[0].card, id: `p${n}`, price_min: n } }));
    expect(priceMerge(l, props, true).map((x) => x.id)).toEqual(["l0", "p2", "l1", "p9", "l2"]);
    expect(priceMerge([l[1], l[0], l[2]], [props[1], props[0]], false).map((x) => x.id)).toEqual(["p9", "l1", "p2", "l0", "l2"]);
  });
});
