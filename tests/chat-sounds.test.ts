// Chat sounds (owner, 22 Dec 2026): a sound when a message arrives and when one is sent, with an on/off switch.
import { readFileSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import fil from "@/messages/fil.json";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("chat sounds", () => {
  it("ships the two small sounds", () => {
    for (const f of ["public/sounds/flame-message.mp3", "public/sounds/flame-sent.mp3"]) {
      const size = statSync(new URL(`../${f}`, import.meta.url)).size;
      expect(size).toBeGreaterThan(1000);
      expect(size).toBeLessThan(40_000);
    }
  });
  it("plays for incoming and sent messages, and the site-wide alert skips your own and the open chat", () => {
    const room = read("components/chat/chat-thread.tsx");
    expect(room).toMatch(/playChatSound\("message"\)/);
    expect(room).toMatch(/playChatSound\("sent"\)/);
    const alerts = read("components/chat/chat-sounds.tsx");
    expect(alerts).toMatch(/m\.sender_id === me/);
    expect(alerts).toMatch(/OPEN_CHAT\.id === chat/);
    expect(read("app/layout.tsx")).toMatch(/<ChatAlerts me=/);
  });
  it("respects the off switch and has both languages", () => {
    expect(read("lib/chat-sound.ts")).toMatch(/!chatSoundOn\(\)\) return;/);
    for (const k of ["chat.sound_on", "chat.sound_off", "chat.sound_turn_on", "chat.sound_turn_off"] as const) {
      expect((en as Record<string, string>)[k]).toBeTruthy();
      expect((fil as Record<string, string>)[k]).toBeTruthy();
    }
  });
});
