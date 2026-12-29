// Owner, 23 Dec 2026: a phone with the site already open kept the old version after a fix went live.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("new version reload", () => {
  it("open pages load a newer live version on wake-up, every 10 minutes and on page moves, once per version, never while typing", () => {
    const c = read("components/layout/new-version-reload.tsx");
    for (const s of ['fetch("/api/version", { cache: "no-store" })', '"visibilitychange"', "10 * 60_000", "if (!typing()) reloadFor(v)", "mph-reloaded-for", "}, [path]);"]) expect(c).toContain(s);
    expect(read("next.config.ts")).toMatch(/NEXT_PUBLIC_BUILD_SHA: process\.env\.VERCEL_GIT_COMMIT_SHA \|\| "dev"/);
    expect(read("app/api/version/route.ts")).toMatch(/sha: process\.env\.VERCEL_GIT_COMMIT_SHA \|\| "dev"/);
    expect(read("app/layout.tsx")).toContain("<NewVersionReload />");
  });
});
