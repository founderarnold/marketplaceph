import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { SELLER_TYPES, STOCK_STATUSES } from "@/lib/domain";
import { CATEGORY_TEMPLATES, TEMPLATES, cardFacts, cleanDetails, facts, fieldsFor, sellerTypesFor, storeFieldsFor, templateKeyFor, unitSuffix, usesCart, type Template } from "@/lib/industries";
import { applyFilters, parseSearchParams, type FilterBuilder } from "@/lib/search";
import { listingDraft, cleanFlameProperty } from "@/lib/flame-property-draft";
import en from "@/messages/en.json";
import fil from "@/messages/fil.json";

const sql = readFileSync(new URL("../supabase/migrations/20261015000001_category_taxonomy.sql", import.meta.url), "utf8");
const majors = [...sql.slice(0, sql.indexOf("-- Sub-categories")).matchAll(/^ {2}\('([a-z0-9-]+)',/gm)].map((m) => m[1]);
const subs = [...sql.matchAll(/'([a-z0-9-]+--[a-z0-9-]+)'/g)].map((m) => m[1]);
const missing = (slug: string, d: object) => cleanDetails(fieldsFor(slug), d).missing.map((f) => f.key);

describe("every category has a template", () => {
  it("covers all 30 main categories, and only real ones", () => {
    expect(majors).toHaveLength(30);
    expect(Object.keys(CATEGORY_TEMPLATES).sort()).toEqual([...majors].sort());
  });
  it("only names sub-categories that exist", () => {
    for (const [major, c] of Object.entries(CATEGORY_TEMPLATES))
      for (const list of Object.values(c.subs ?? {})) for (const s of list!) expect(subs, `${major}--${s}`).toContain(`${major}--${s}`);
    const real = new Set(subs.map((s) => s.split("--")[1]));
    for (const t of Object.values(TEMPLATES) as Template[]) for (const f of t.fields) for (const s of [...(f.only ?? []), ...(f.not ?? [])]) expect(real.has(s), `${f.key}: ${s}`).toBe(true);
  });
  it("has sound fields: unique keys, options for choices, both languages, and conditions that point at a real answer", () => {
    for (const [name, t] of Object.entries(TEMPLATES) as [string, Template][]) for (const list of [t.fields, t.storeFields ?? []]) {
      const keys = list.map((f) => f.key);
      expect(new Set(keys).size, name).toBe(keys.length);
      for (const f of list) {
        expect(f.label[0] && f.label[1], `${name}.${f.key}`).toBeTruthy();
        if (f.type === "select" || f.type === "multi") expect(f.options!.length, `${name}.${f.key}`).toBeGreaterThan(1);
        if (f.when) { const on = list.find((x) => x.key === f.when![0])!; for (const v of f.when[1]) expect(on.options!.some((o) => o[0] === v), `${name}.${f.key} when ${v}`).toBe(true); }
        if (f.required) expect(f.more, `${name}.${f.key} is required but tucked away`).toBeFalsy();
      }
    }
    for (const m of majors) { const k = storeFieldsFor(m).map((f) => f.key); expect(new Set(k).size, m).toBe(k.length); }
  });
  it("keeps the longest possible answers under the database limit", () => {
    for (const s of [...majors, ...subs]) for (const [fields, limit] of [[fieldsFor(s), 12000], [storeFieldsFor(s), 8000]] as const)
      expect(fields.reduce((a, f) => a + f.key.length + 8 + (f.type === "text" ? f.max ?? 200 : 100), 0), s).toBeLessThan(limit);
  });
  it("picks the template by sub-category", () => {
    expect(templateKeyFor("automotive-moto-ev--cars")).toBe("vehicle");
    expect(templateKeyFor("automotive-moto-ev--tires")).toBe("parts");
    expect(templateKeyFor("events-catering-hospitality--hotels-and-resorts")).toBe("venue");
    expect(templateKeyFor("unknown")).toBe("general");
    expect(templateKeyFor(null)).toBe("general");
  });
  it("houses, vehicles and franchises have no cart; products and services keep it", () => {
    expect(["real-estate-commercial--offices", "automotive-moto-ev--cars", "business-opportunities"].map(usesCart)).toEqual([false, false, false]);
    expect(["food-beverages--coffee", "home-repair-technical-services--plumber", undefined].map(usesCart)).toEqual([true, true, true]);
  });
  it("suggests seller types that exist, in both languages", () => {
    for (const m of majors) { const s = sellerTypesFor(m); expect(s.length).toBeGreaterThan(1); for (const x of s) expect(SELLER_TYPES).toContain(x); }
    for (const d of [en, fil] as Record<string, string>[]) {
      for (const s of SELLER_TYPES) expect(d[`seller.${s}`]).toBeTruthy();
      for (const sc of ["service", "property", "vehicle", "opportunity"]) for (const k of [...STOCK_STATUSES.map((s) => `stock.${sc}.${s}`), `sell.name.${sc}`, `listing.ask.${sc}`, `listing.care.${sc}`, `store.shelf.${sc}`, `store.gone.${sc}`]) expect(d[k], k).toBeTruthy();
    }
  });
});

describe("answers are checked on the server", () => {
  it("keeps known fields only, with sound values", () => {
    const { details, bad } = cleanDetails(fieldsFor("real-estate-commercial--house-and-lot"), { offer: "sale", posted_by: "owner", bedrooms: "3", floor_area: "1,200.5", bathrooms: -1, title_status: "made-up", evil: "<script>", nearby: "x".repeat(900), pay_options: ["cash", "evil"] });
    expect(details).toEqual({ offer: "sale", posted_by: "owner", bedrooms: 3, floor_area: 1200.5, nearby: "x".repeat(200), pay_options: ["cash"] });
    expect(bad.map((f) => f.key)).toEqual(["bathrooms"]);
    for (const junk of [null, "x", [], 5]) expect(cleanDetails(fieldsFor("groceries"), junk).details).toEqual({});
  });
  it("asks for the broker's PRC license when the poster is not the owner, and the License to Sell for pre-selling", () => {
    const s = "real-estate-commercial--condominiums";
    expect(missing(s, {})).toEqual(["offer", "posted_by"]);
    expect(missing(s, { offer: "sale", posted_by: "owner" })).toEqual([]);
    for (const by of ["broker", "salesperson", "referral"]) expect(missing(s, { offer: "sale", posted_by: by })).toEqual(["broker_name", "prc_no"]);
    expect(missing(s, { offer: "presale", posted_by: "developer" })).toEqual(["lts_no"]);
  });
  it("drops answers to questions that no longer apply", () => {
    expect(cleanDetails(fieldsFor("real-estate-commercial"), { offer: "sale", posted_by: "owner", prc_no: "123", move_in: "2 months" }).details).toEqual({ offer: "sale", posted_by: "owner" });
  });
  it("land has no bedrooms", () => {
    expect(fieldsFor("real-estate-commercial--residential-lots").map((f) => f.key)).not.toContain("bedrooms");
    expect(fieldsFor("real-estate-commercial--house-and-lot").map((f) => f.key)).toContain("bedrooms");
  });
});

describe("what buyers see", () => {
  it("shows readable facts in both languages, and short ones on cards", () => {
    const s = "real-estate-commercial--house-and-lot", d = { offer: "sale", bedrooms: 3, bathrooms: 2, floor_area: 1200, posted_by: "owner" };
    expect(cardFacts(s, d, "en")).toEqual(["For sale", "3 BR", "2 bath", "1,200 sqm"]);
    expect(cardFacts(s, d, "fil")[0]).toBe("Ibinebenta");
    expect(cardFacts("automotive-moto-ev--cars", { year: 2019, mileage: 65000, transmission: "automatic" }, "en")).toEqual(["2019", "65,000 km", "Automatic"]);
    expect(cardFacts(s, { ...d, bedrooms: 0 }, "en")[1]).toBe("Studio");
    expect(cardFacts(undefined, null, "en")).toEqual([]);
  });
  it("only a full https address becomes a link", () => {
    const link = (portfolio: string) => facts(fieldsFor("advertising-marketing-creative"), { portfolio }, "en")[0];
    expect(link("https://a.example/x").href).toBe("https://a.example/x");
    for (const v of ["javascript:alert(1)", "http://a.example", "see https://a.example"]) expect(link(v).href).toBeUndefined();
  });
  it("adds the unit to a price only when it says something", () => {
    const u = (unit: string, price_min: number | null = 5) => unitSuffix({ price_type: "fixed", price_min, unit });
    expect([u("month"), u("pc"), u("property"), u("guest"), u("kg", null)]).toEqual([" / month", "", "", " / guest", ""]);
  });
});

describe("search filters", () => {
  it("reads only the filters of the chosen category", () => {
    const f = (sp: Record<string, string>) => parseSearchParams(sp).details;
    expect(f({ category: "real-estate-commercial--condominiums", d_offer: "lease", d_bedrooms: "2", d_transmission: "manual" })).toEqual([{ key: "offer", value: "lease" }, { key: "bedrooms", value: 2 }]);
    expect(f({ category: "real-estate-commercial", d_offer: "x),or(", d_bedrooms: "-1" })).toEqual([]);
    expect(f({ d_offer: "lease" })).toEqual([]);
  });
  it("matches a choice exactly and a number as a minimum", () => {
    const calls: unknown[][] = [];
    const q = new Proxy({}, { get: (_, m) => (...a: unknown[]) => { calls.push([m, ...a]); return q; } }) as unknown as FilterBuilder<never>;
    applyFilters(q as never, parseSearchParams({ category: "real-estate-commercial", d_offer: "lease", d_bedrooms: "2" }), null);
    expect(calls).toContainEqual(["eq", "details->>offer", "lease"]);
    expect(calls).toContainEqual(["gte", "details->bedrooms", 2]);
  });
});

describe("a property copied from flameph.org", () => {
  const raw = (description: string) => cleanFlameProperty({ code: "RE-0007", title: "Sample home", propertyType: "Residential property", offer: "lease", price: 25000, province: "Pampanga", city: "Angeles City", photoUrls: [], description })!;
  const draft = (d: string) => listingDraft(raw(d), [], { regions: [], provinces: [], cities: [] }).details;
  it("fills in only what flameph.org wrote", () => {
    expect(draft("Nice home.\n\nFloor area: 1,200.5 sqm\nLot area: 150 sqm\nCost to move in: 2 months deposit\nAllowed use (zoning): Residential\n\nHandled by Mapiles Realty Corporate H. Licensed broker: Dr. Sample Broker, PRC license no. 0001234, DHSUD registration no. 9.\nFull details: https://x"))
      .toEqual({ offer: "lease", floor_area: 1200.5, lot_area: 150, move_in: "2 months deposit", zoning: "Residential", broker_name: "Dr. Sample Broker", prc_no: "0001234" });
  });
  it("never invents a license", () => expect(draft("Nice home.")).toEqual({ offer: "lease" }));
});

// ---- Database (local Supabase) ----
const URL_ = process.env.NEXT_PUBLIC_SUPABASE_URL!, ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const as = async (email: string) => { const c = createClient(URL_, ANON, { auth: { persistSession: false } }); const { error } = await c.auth.signInWithPassword({ email, password: "password123" }); if (error) throw error; return c; };
describe("database rules for the new columns", () => {
  it("owners may save details; others may not; banned words, lists and oversize text are refused", async () => {
    const s1 = await as("seller1@marketplaceph.test"), s2 = await as("seller2@marketplaceph.test");
    const me = (await s1.auth.getUser()).data.user!.id;
    const { data: store } = await s1.from("stores").select("id, seller_type").eq("owner_id", me).limit(1).single();
    const { data: cat } = await s1.from("categories").select("id").eq("slug", "real-estate-commercial--condominiums").single();
    const base = { store_id: store!.id, category_id: cat!.id, kind: "service", title: "TEST condo", price_type: "fixed", price_min: 1 };
    const { data: l, error } = await s1.from("listings").insert({ ...base, details: { offer: "lease", bedrooms: 10 } }).select("id, details").single();
    expect(error).toBeNull();
    try {
      const find = async (n: number) => (await s2.from("listings").select("id").eq("id", l!.id).eq("details->>offer", "lease").gte("details->bedrooms", n)).data!.length;
      expect([await find(9), await find(10), await find(11)]).toEqual([1, 1, 0]);
      expect((await s2.from("listings").update({ details: {} }).eq("id", l!.id).select("id")).data).toEqual([]);
      expect((await s2.from("stores").update({ industry: "groceries" }).eq("id", store!.id).select("id")).data).toEqual([]);
      const save = async (details: unknown) => (await s1.from("listings").update({ details }).eq("id", l!.id)).error?.message ?? "";
      expect(await save({ nearby: "with free shabu" })).toMatch(/cannot be listed/);
      expect(await save([1])).not.toBe("");
      expect(await save({ x: "y".repeat(13000) })).toMatch(/listings_details_ok/);
      expect(await save({ offer: "sale" })).toBe("");
      expect((await s1.from("stores").update({ industry: "not-a-category" }).eq("id", store!.id)).error).not.toBeNull();
      expect((await s1.from("stores").update({ seller_type: "real_estate_broker" }).eq("id", store!.id)).error).toBeNull();
    } finally {
      await s1.from("listings").delete().eq("id", l!.id);
      await s1.from("stores").update({ seller_type: store!.seller_type }).eq("id", store!.id);
    }
  });
});
