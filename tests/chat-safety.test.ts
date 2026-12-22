// FLAME PH Chat, Phase 1 (owner said yes 23 Dec 2026): Block in chat, safe retries, multi-line box, scam warning.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import en from "@/messages/en.json";
import fil from "@/messages/fil.json";
import { scamHint } from "@/lib/scam-check";

const read = (p: string) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

describe("scam warning in chat", () => {
  it("flags pay-first, wallet or bank with a number, and requests for codes", () => {
    for (const t of ["Bayad muna po bago ko ipadala", "Need advance payment po", "GCash 0917 123 4567 po", "BDO account number 001234567890"]) expect(scamHint(t), t).toBe("payment");
    for (const t of ["Pakisend po yung OTP", "Ano yung CVV ng card mo?"]) expect(scamHint(t), t).toBe("secret");
  });
  it("stays quiet on ordinary talk", () => {
    for (const t of ["Is this still available?", "Can we do COD or meet up (kaliwaan)?", "Call me at 0917 123 4567", "I forgot my password"]) expect(scamHint(t), t).toBeNull();
  });
});

describe("chat block and retry", () => {
  const sql = read("supabase/migrations/20261223000001_chat_block_and_retry.sql");
  it("blocks only new person-typed messages, both ways, in shop and job chats", () => {
    expect(sql).toMatch(/create table if not exists public\.user_blocks/);
    expect(sql).toMatch(/enable row level security/);
    expect(sql).toMatch(/using \(blocker_id = auth\.uid\(\)\)/);
    expect(sql).toMatch(/if new\.is_system then return new; end if;/);
    expect(sql).toMatch(/before insert on public\.messages/);
    expect(sql).toMatch(/before insert on public\.job_messages/);
    expect(sql).not.toMatch(/drop table|disable row level security/i);
  });
  it("a retry with the same client id never makes a second message", () => {
    expect(sql).toMatch(/messages_client on public\.messages \(sender_id, client_id\)/);
    const c = read("components/chat/chat-thread.tsx");
    expect(c).toMatch(/error\?\.code === "23505"/);
    expect(c).toMatch(/chat\.retry/);
    expect(c).toMatch(/<textarea/);
    expect(c).toMatch(/mph_draft_/);
    expect(c).toMatch(/ReportButton targetType="user"/);
    expect(c).toMatch(/ReportButton targetType="message"/);
  });
  it("every new word is in English and Filipino", () => {
    for (const k of ["chat.sending", "chat.sent", "chat.not_sent", "chat.retry", "chat.scam_payment", "chat.scam_secret", "chat.block", "chat.unblock", "chat.block_yes", "chat.block_explain", "chat.you_blocked", "chat.cant_reply"]) {
      expect((en as Record<string, string>)[k], k).toBeTruthy();
      expect((fil as Record<string, string>)[k], k).toBeTruthy();
    }
  });
});
