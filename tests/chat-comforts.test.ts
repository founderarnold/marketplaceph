// FLAME PH Chat Phase 3 on MarketplacePH (20261224000001): photos, PDFs and voice notes, reply, react, edit, remove,
// search. Database checks run on a local copy (supabase/tests/chat_comforts.sql).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import fil from "@/messages/fil.json";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const sql = read("supabase/migrations/20261224000001_chat_comforts.sql");

describe("chat comforts", () => {
  it("keeps chat files private, limited, and only the sender's own upload", () => {
    expect(sql).toMatch(/file_size_limit = 10485760/);
    expect(sql).toMatch(/'application\/pdf'/);
    expect(sql).not.toMatch(/image\/svg|text\/html/);
    expect(sql).toMatch(/split_part\(new\.image_path, '\/', 1\) <> new\.sender_id::text/);
    expect(sql).toMatch(/m\.removed_at is null/);
    expect(sql).not.toMatch(/public = true/);
  });
  it("limits edit to 15 minutes, keeps reported messages, and closes new functions to visitors", () => {
    expect(sql).toMatch(/interval '15 minutes'/);
    expect(sql).toMatch(/hint = 'under_review'/);
    for (const f of ["edit_chat_message(uuid, text)", "remove_chat_message(uuid)", "react_chat_message(uuid, text)", "search_my_chats(text, int)"]) {
      expect(sql).toContain(`revoke all on function public.${f} from public, anon;`);
    }
    expect(sql).toMatch(/alter table public\.chat_reactions enable row level security/);
    expect(sql).not.toMatch(/add table public\.chat_reactions/);
  });
  it("works before the database update and uses the extras after it", () => {
    const page = read("app/messages/[id]/page.tsx");
    expect(page).toMatch(/const comforts = !v3\.error;/);
    const room = read("components/chat/chat-thread.tsx");
    expect(room).toMatch(/const extras = comforts && kind === "shop";/);
    expect(room).toMatch(/uploadChatFile\(/);
    expect(read("app/messages/page.tsx")).toMatch(/const canSearch = !found\.error;/);
    expect(read("lib/chat-media.ts")).not.toMatch(/getPublicUrl/);
  });
  it("has every new chat text in English and Filipino", () => {
    const keys = Object.keys(en).filter((k) => /^chat\.(attach|reply|react|edit|remove|search|voice|err_)/.test(k));
    expect(keys.length).toBeGreaterThan(10);
    for (const k of keys) expect((fil as Record<string, string>)[k], k).toBeTruthy();
  });
});
