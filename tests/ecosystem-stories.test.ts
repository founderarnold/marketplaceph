// Home top like flameph.org's (owner, 20 Dec 2026): "What's your next move?" and Stories shared from FLAME PH.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CREATE_STORY_URL, STORIES_API, cleanStories, storyHandoff } from "@/lib/ecosystem-stories";
import en from "@/messages/en.json";
import fil from "@/messages/fil.json";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("shared stories from FLAME PH", () => {
  it("reads only MarketplacePH's list and sends Create story to flameph.org with MarketplacePH ticked", () => {
    expect(STORIES_API).toBe("https://www.flameph.org/api/ecosystem/stories?site=marketplaceph");
    expect(CREATE_STORY_URL).toBe("https://www.flameph.org/new-post?share=marketplaceph&story=1#post-photos");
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

  it("several stories per member (22 Dec 2026), sounds and links only from flameph.org; older answers still work", () => {
    const [m] = cleanStories({ stories: [{ id: "p1", name: "Mitch", picture: "https://x.supabase.co/a.jpg", url: "https://www.flameph.org/posts/p1", items: [
      { id: "p1:0", picture: "https://x.supabase.co/a.jpg", url: "https://www.flameph.org/posts/p1", storyUrl: "https://www.flameph.org/stories/p1", sound: { title: "Kapihan Lo-fi", url: "https://www.flameph.org/sounds/stories/kapihan-lofi.mp3" } },
      { id: "p1:1", picture: "https://x.supabase.co/b.jpg", url: "https://www.flameph.org/posts/p1", storyUrl: "https://evil.example/s", sound: { title: "x", url: "https://evil.example/x.mp3" } },
      { id: "p1:2", picture: "javascript:alert(1)", url: "https://www.flameph.org/posts/p1" },
    ] }] });
    expect(m.items.map((i) => i.id)).toEqual(["p1:0", "p1:1"]);
    expect(m.items[0].sound?.title).toBe("Kapihan Lo-fi");
    expect(m.items[1].sound).toBeNull();
    expect(m.items[1].storyUrl).toBe("https://www.flameph.org/posts/p1");
    expect(storyHandoff(m.items[0], " Interested! ")).toBe("https://www.flameph.org/stories/p1?say=Interested!");
    expect(storyHandoff(m.items[0])).toBe("https://www.flameph.org/stories/p1");
    const [old] = cleanStories({ stories: [{ id: "9", picture: "https://x/a.jpg", url: "https://www.flameph.org/posts/9" }] });
    expect(old.items).toHaveLength(1);
  });

  it("opens the shared full-screen viewer, an exact copy of flameph.org's", () => {
    const c = read("components/home/ecosystem-stories.tsx");
    expect(c).toMatch(/import "@\/lib\/story-viewer\.js";/);
    expect(c).toMatch(/mode: "partner"/);
    expect(c).not.toMatch(/<dialog/);
    expect(read("lib/story-viewer.js")).toMatch(/root\.FlameStoryViewer = \{/);
    expect(read("next.config.ts")).toMatch(/media-src 'self' https:\/\/ltkvrqaihkmpsdmcwhtg\.supabase\.co https:\/\/www\.flameph\.org/);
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
