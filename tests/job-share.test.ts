// Shared job links (owner, 23 Dec 2026): in Messenger a MarketplacePH job link had no picture and looked like spam.
import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { clip, jobShare, payText } from "@/lib/job-share";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const row = {
  title: "Marketing Manager", company_name: "MarketplacePH Online Store", description: "Own the marketing plan that grows sellers,\n buyers and job seekers.",
  work_setup: "onsite", employment_type: "full_time", salary_min: 25000, salary_max: 35000, salary_period: "month",
  psgc_cities: { name: "City of San Fernando" }, psgc_provinces: { name: "Pampanga" },
};

describe("job link previews", () => {
  it("says who is hiring, where, the pay and the type, in one line under the title", () => {
    const s = jobShare(row);
    expect(s.title).toBe("Hiring: Marketing Manager · City of San Fernando, Pampanga");
    expect(s.description).toMatch(/^MarketplacePH Online Store · PHP 25,000 – 35,000 \/ month · Full-time · On-site\. Own the marketing plan/);
    expect(s.description.length).toBeLessThanOrEqual(190);
    expect(jobShare({ ...row, work_setup: "remote" }).place).toBe("Work from home");
  });
  it("leaves out pay that wasn't given, and cuts long words at a space", () => {
    expect(payText(null, null, "month")).toBeNull();
    expect(payText(500, null, "day")).toBe("PHP 500 / day");
    expect(clip("a ".repeat(200), 20).endsWith("…")).toBe(true);
    expect(jobShare({ ...row, salary_min: null, salary_max: null }).description).not.toMatch(/PHP/);
  });
  it("every job page has a picture, a site name and a large card; only active posts are read", () => {
    const img = read("app/jobs/[id]/opengraph-image.tsx");
    expect(img).toMatch(/export const size = \{ width: 1200, height: 630 \}/);
    expect(img).toMatch(/WE'RE HIRING/);
    expect(img).toMatch(/assets\/og\/marketplaceph-wordmark\.png/);
    expect(statSync(new URL("../assets/og/marketplaceph-wordmark.png", import.meta.url)).size).toBeGreaterThan(10_000);
    const page = read("app/jobs/[id]/page.tsx");
    expect(page).toMatch(/siteName: "MarketplacePH Jobs"/);
    expect(page).toMatch(/card: "summary_large_image"/);
    expect(read("lib/job-share-server.ts")).toMatch(/\.eq\("status", "active"\)/);
    // Link-preview robots get the head at once and are never sent to the FLAME PH sign-in check.
    expect(read("next.config.ts")).toMatch(/facebookexternalhit/);
    expect(read("proxy.ts")).toMatch(/facebookexternalhit/);
  });
});
