// Owner ask 23 Dec 2026: voice notes were blocked by the site's own Permissions-Policy (microphone=()), and the only help
// was a one-line "Please allow the microphone…". Same recorder as flameph.org (flameph-web2 PR #150).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import words from "@/messages/voice-words.json";
import { canHold, micDevice, micProblem, needsExplainer, unblockSteps, voiceT } from "@/lib/voice-help";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("voice notes", () => {
  it("the microphone is allowed for this site only; the camera stays off", () => {
    const cfg = read("next.config.ts");
    expect(cfg).toMatch(/"Permissions-Policy", value: "camera=\(\), microphone=\(self\),/);
    expect(cfg).not.toMatch(/value: "[^"]*microphone=\(\)/);
  });

  it("browser errors become plain problems, with steps for each phone in English, Taglish and Bisaya", () => {
    expect(micProblem({ name: "NotAllowedError" })).toBe("blocked");
    expect(micProblem({ name: "NotFoundError" })).toBe("no_mic");
    expect(micProblem({ name: "NotReadableError" })).toBe("busy");
    expect(micDevice("Mozilla/5.0 (Linux; Android 14) [FB_IAB/MESSENGER;FBAV/480.0]")).toBe("inapp");
    const w = words as unknown as Record<string, Record<string, string>>;
    for (const lang of ["en", "fil", "ceb"]) {
      expect(Object.keys(w[lang]).sort()).toEqual(Object.keys(w.en).sort());
      for (const d of ["android", "iphone-safari", "iphone-other", "inapp", "desktop"] as const) {
        for (const s of unblockSteps(d, lang)) expect(s.startsWith("steps.")).toBe(false);
      }
    }
    expect(JSON.stringify(words)).not.toMatch(/flameph\.org|FLAME PH/);
    expect(voiceT("en")("ask.body")).toContain("MarketplacePH");
  });

  it("explain before the browser asks; hold-to-talk only once allowed", () => {
    expect(needsExplainer("prompt", true)).toBe(true);
    expect(needsExplainer("granted", false)).toBe(false);
    expect(canHold("granted")).toBe(true);
    expect(canHold("prompt")).toBe(false);
  });

  it("the recorder: tap or hold, listen first, 48px buttons, a help panel", () => {
    const r = read("components/chat/voice-recorder.tsx");
    for (const s of ["onPointerDown", "pointercancel", 'finish("review")', 'role="dialog"', "unblockSteps(", "size-12", "createPortal", "CHAT_LANG_COOKIE"]) expect(r).toContain(s);
    expect(r).not.toMatch(/onError\("mic_blocked"\)/);
    expect(read("components/chat/chat-extras.tsx")).toContain('export { VoiceRecorder } from "@/components/chat/voice-recorder"');
  });
});
