// Owner 24 Dec 2026: write down every chat report to FLAME PH that fails, and why.
import { describe, expect, it } from "vitest";
import { chatReportProblem } from "@/lib/chat-inbox";

describe("chat report problems", () => {
  it("says nothing when every chat arrived", () => {
    expect(chatReportProblem(["shop:a1"], { results: [{ ref: "shop:a1", result: "saved" }, { ref: "shop:b2", result: "unchanged" }] })).toBeNull();
  });
  it("names the chat ids and FLAME PH's answer, nothing else", () => {
    expect(chatReportProblem(["shop:a1"], { results: [{ ref: "shop:a1", result: "unknown_member" }] })).toBe("FLAME PH chat report not saved: shop:a1=unknown_member");
  });
  it("says when there was no answer at all", () => {
    expect(chatReportProblem(["job:9", "shop:1"], null)).toMatch(/no answer .* 2 chat\(s\): job:9 shop:1$/);
  });
});
