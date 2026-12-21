// Home top like flameph.org's (owner, 20 Dec 2026): "What's your next move?" and Stories shared from FLAME PH.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CREATE_STORY_URL, STORIES_API, cleanStories } from "@/lib/ecosystem-stories";
import en from "@/messages/en.json";
import fil from "@/messages/fil.json";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("shared stories from FLAME PH", () => {
  it("reads only MarketplacePH's list and sends Create story to flameph.org with MarketplacePH ticked", () => {
    expect(STORIES_API).toBe("https://www.flameph.org/api/ecosystem/stories?site=marketplaceph");
    expect(CREATE_STORY_URL).toBe("https://www.flameph.org/new-post?share=marketplaceph#post-photos");
  });

  it("keeps only well-formed stories with https links to FLAME PH", () => {
    const out = cleanStories({ stories: [
      { id: "1", name: "  Example   Shop ", picture: "https://x.supabase.co/a.jpg", url: "https://www.flameph.org/posts/1", caption: "Hello" },
      { id: "2", name: "Bad", picture: "javascript:alert(1)", url: "https://www.flameph.org/posts/2" },
      { id: "3", name: "Elsewhere", picture: "https://x.supabase.co/b.jpg", url: "https://evil.example/posts/3" },
      { id: "4", name: "Video", video: "https://x.supabase.co/v.mp4", url: "https://www.flameph.org/posts/4" },
      null,
    ] });
    expect(out.map((s) => s.id)).toEqual(["1", "4"]);
    expect(out[0].name).toBe("Example Shop");
    expect(out[1].picture).toBeNull();
    expect(cleanStories("nope")).toEqual([]);
    expect(cleanStories({ stories: Array.from({ length: 20 }, (_, i) => ({ id: String(i), picture: "https://x/a.jpg", url: "https://www.flameph.org/posts/x" })) })).toHaveLength(12);
  });

  it("is on both homes, and every word has English and Filipino", () => {
    expect(read("app/page.tsx")).toMatch(/<EcosystemTop nextMoveHref="\/sell\/new" \/>/);
    expect(read("components/home/business-home.tsx")).toMatch(/<EcosystemTop nextMoveHref="\/updates"/);
    const keys = Object.keys(en).filter((k) => k.startsWith("eco."));
    expect(keys.length).toBeGreaterThanOrEqual(10);
    for (const k of keys) expect((fil as Record<string, string>)[k], k).toBeTruthy();
    expect((en as Record<string, string>)["eco.next_move"]).toBe("What's your next move?");
  });
});
