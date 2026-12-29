// The Mapiles list on a partner's storefront: only links to flameph.org property pages are shown, and pages keep the choices.
import { describe, expect, it } from "vitest";
import { cleanMapilesList, mapilesHref, readMapilesAsk } from "@/lib/mapiles-list-data";
import en from "@/messages/en.json";
import fil from "@/messages/fil.json";

const HOME = "https://www.flameph.org/real-estate-for-msmes/properties/";
const item = (o = {}) => ({ code: "RE-0001", title: "Sample home", offer: "For sale", price: "₱5,000,000", place: "Angeles City, Pampanga", kind: "House and lot", size: "", photo: "https://www.flameph.org/_next/image?url=x", url: `${HOME}RE-0001?ref=abc`, ...o });
const answer = (items: unknown[], o = {}) => ({ result: "ok", total: 900, found: 30, page: 2, pages: 2, note: "Broker line", types: ["Lot", "Lot"], provinces: ["Pampanga"], items, ...o });

describe("Mapiles list on a storefront", () => {
  it("keeps good properties and drops every link that does not open that property on flameph.org", () => {
    const bad = ["https://evil.example/RE-0001", `${HOME}RE-0002`, `${HOME}RE-00011`, `${HOME}RE-0001/../../x`, "javascript:alert(1)", undefined].map((url) => item({ url }));
    const list = cleanMapilesList(answer([item(), item({ url: `${HOME}RE-0001` }), ...bad, null, item({ title: "" })]));
    expect(list?.items).toHaveLength(2);
    expect(list).toMatchObject({ total: 900, found: 30, page: 2, pages: 2, types: ["Lot"] });
    expect(cleanMapilesList(answer([item({ photo: "javascript:1" })]))?.items[0].photo).toBeNull();
  });
  it("shows nothing when flameph.org says off or sends something else", () => {
    for (const x of [null, "x", {}, { result: "off" }, { result: "ok" }]) expect(cleanMapilesList(x)).toBeNull();
  });
  it("reads the choices safely and keeps them in the page links", () => {
    const ask = readMapilesAsk({ q: "  Angeles  City ", offer: "steal", type: ["Lot", "x"], page: "-3" });
    expect(ask).toEqual({ page: 1, size: 24, q: "angeles city", offer: "", type: "Lot", province: "" });
    expect(mapilesHref("my-store", ask, 2)).toBe("/store/my-store/properties?q=angeles+city&type=Lot&page=2");
    expect(mapilesHref("my-store", readMapilesAsk({}), 1)).toBe("/store/my-store/properties");
  });
  it("has every text in English and Filipino", () => {
    const keys = (m: object) => Object.keys(m).filter((k) => k.startsWith("mapiles."));
    expect(keys(fil)).toEqual(keys(en));
  });
});
