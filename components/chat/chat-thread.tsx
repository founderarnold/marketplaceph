"use client";

import { Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { chatChanged } from "@/app/actions/chat-inbox";
import { setChatBlock } from "@/app/actions/engage";
import { ChatSoundToggle, OPEN_CHAT } from "@/components/chat/chat-sounds";
import { ReportButton } from "@/components/listing/engage-buttons";
import { useT } from "@/lib/i18n/client";
import { playChatSound } from "@/lib/chat-sound";
import { scamHint } from "@/lib/scam-check";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/** "3:45 PM" today, "Oct 12, 3:45 PM" on older days. */
// Fixed to Philippine time so the server render and the browser agree (no hydration mismatch, no UTC times).
const TZ = "Asia/Manila";
const dayOf = (d: Date) => d.toLocaleDateString("en-PH", { timeZone: TZ });
function stamp(iso: string) {
  const d = new Date(iso);
  const today = dayOf(d) === dayOf(new Date());
  return d.toLocaleString("en-PH", today ? { timeZone: TZ, hour: "numeric", minute: "2-digit" } : { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export type ChatMessage = {
  id: string;
  sender_id: string;
  body: string | null;
  created_at: string;
  read_at: string | null;
  /** Automatic order / application update (shown as a centred card with a button), not something a person typed. */
  is_system?: boolean;
  system_kind?: string | null;
  system_link?: string | null;
  client_id?: string | null;
  /** Only on this phone: still sending, or failed (with Retry). */
  status?: "sending" | "failed";
};

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID()
  : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16)));

export function ChatThread({
  conversationId,
  me,
  initial,
  kind = "shop",
  other,
}: {
  conversationId: string;
  me: string;
  initial: ChatMessage[];
  /** "shop" = buyer ⇄ seller, "job" = job applicant ⇄ employer (the id is then the job thread id). */
  kind?: "shop" | "job";
  /** The person on the other side, for Block and Report (FLAME PH Chat, Phase 1). */
  other?: { id: string; name: string; iBlocked: boolean; blocked: boolean };
}) {
  const table = kind === "job" ? "job_messages" : "messages";
  const keyCol = kind === "job" ? "thread_id" : "conversation_id";
  const { t } = useT();
  const [supabase] = useState(() => createClient());
  const [messages, setMessages] = useState<ChatMessage[]>(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [iBlocked, setIBlocked] = useState(other?.iBlocked ?? false);
  const [blocked, setBlocked] = useState(other?.blocked ?? false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const draftKey = `mph_draft_${conversationId}`;
  // One inbox (Phase 2): after a send or a read, let FLAME PH know so this chat's row there is right. Bunched up, so a
  // burst of messages makes one call.
  const flameTimer = useRef<number | undefined>(undefined);
  const tellFlame = useRef(() => {});
  tellFlame.current = () => {
    window.clearTimeout(flameTimer.current);
    flameTimer.current = window.setTimeout(() => { chatChanged(kind === "job" ? "job" : "shop", conversationId).catch(() => {}); }, 1500);
  };

  // The half-written message stays on this phone until it is sent.
  useEffect(() => {
    try { const d = localStorage.getItem(draftKey); if (d) setText(d); } catch { /* private mode */ }
  }, [draftKey]);
  useEffect(() => {
    try { if (text.trim()) localStorage.setItem(draftKey, text); else localStorage.removeItem(draftKey); } catch { /* private mode */ }
  }, [draftKey, text]);

  // This chat is open: the site-wide alert stays quiet for it (this screen plays its own sound).
  useEffect(() => {
    OPEN_CHAT.id = conversationId;
    return () => { if (OPEN_CHAT.id === conversationId) OPEN_CHAT.id = null; };
  }, [conversationId]);

  // Realtime: new messages in this conversation (RLS limits what the socket receives to participants).
  useEffect(() => {
    const markRead = () => (kind === "job" ? supabase.rpc("mark_job_thread_read", { p_thread: conversationId }) : supabase.rpc("mark_conversation_read", { p_conv: conversationId })).then(() => tellFlame.current());
    markRead();
    const channel = supabase
      .channel(`messages:${conversationId}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table, filter: `${keyCol}=eq.${conversationId}` },
        (payload) => {
          const m = payload.new as ChatMessage;
          setMessages((prev) => {
            const i = prev.findIndex((x) => x.id === m.id || (!!m.client_id && x.client_id === m.client_id));
            if (i < 0) return [...prev, m];
            const next = [...prev];
            next[i] = m;
            return next;
          });
          if (m.sender_id !== me) { markRead(); if (!m.is_system) playChatSound("message"); }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, me, supabase, kind, table, keyCol]);

  // Scroll only the message list (scrollIntoView would also scroll the whole page on every message).
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages.length]);

  const cols = "id, sender_id, body, created_at, read_at, is_system, system_kind, system_link, client_id";
  async function deliver(m: ChatMessage) {
    const row = { sender_id: me, body: m.body as string, client_id: m.client_id as string };
    let { data, error } =
      kind === "job"
        ? await supabase.from("job_messages").insert({ ...row, thread_id: conversationId }).select(cols).single()
        : await supabase.from("messages").insert({ ...row, conversation_id: conversationId }).select(cols).single();
    // Saved on an earlier try (same client id): use that message instead of making a second one.
    if (error?.code === "23505") {
      ({ data, error } = await supabase.from(kind === "job" ? "job_messages" : "messages").select(cols).eq("sender_id", me).eq("client_id", row.client_id).single());
    }
    if (error || !data) {
      console.error("chat send failed", error?.code, error?.message);
      if (error?.hint === "blocked") setBlocked(true);
      // Rules written for people (too fast, blocked, account restricted) are shown as they are; anything else shows a short code.
      const msg = !error ? t("common.error") : error.message.includes("too fast") ? t("chat.too_fast") : error.code === "P0001" ? error.message : t("chat.err_code", { code: error.code || "?" });
      setMessages((prev) => prev.map((x) => (x.client_id === m.client_id ? { ...x, status: "failed" } : x)));
      return setError(msg);
    }
    tellFlame.current();
    playChatSound("sent");
    setMessages((prev) => {
      const i = prev.findIndex((x) => x.id === data.id || x.client_id === m.client_id);
      if (i < 0) return [...prev, data];
      const next = [...prev];
      next[i] = data;
      return next;
    });
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setError(null);
    const m: ChatMessage = { id: `local-${newId()}`, client_id: newId(), sender_id: me, body: body.slice(0, 2000), created_at: new Date().toISOString(), read_at: null, status: "sending" };
    setMessages((prev) => [...prev, m]);
    setText("");
    void deliver(m);
  }

  function retry(m: ChatMessage) {
    setError(null);
    setMessages((prev) => prev.map((x) => (x.client_id === m.client_id ? { ...x, status: "sending" } : x)));
    void deliver(m);
  }

  async function toggleBlock(on: boolean) {
    if (!other) return;
    const res = await setChatBlock(other.id, on);
    if (!res.ok) return setError(t("common.error"));
    setIBlocked(on);
    setBlocked(on);
    setConfirmBlock(false);
  }

  const canSend = !blocked && !iBlocked;

  return (
    <div className="flex h-[calc(100dvh-16rem)] min-h-80 flex-col rounded-2xl border border-border bg-white md:h-[60vh]">
      <ul ref={list} className="flex-1 space-y-2 overflow-y-auto p-3" aria-live="polite">
        {messages.length === 0 && <li className="rounded-xl bg-muted p-4 text-center text-sm text-muted-foreground">{t("chat.empty_thread")}</li>}
        {messages.map((m) => {
          const mine = m.sender_id === me;
          if (m.is_system && m.system_kind) {
            const isOrder = m.system_kind.startsWith("order.");
            return (
              <li key={m.id} className="flex justify-center">
                <div className="w-full max-w-sm rounded-2xl border border-accent/40 bg-accent-soft px-3 py-2 text-center text-sm">
                  <p className="font-semibold text-brand-dark">{t(`sys.${m.system_kind}`)}</p>
                  {m.system_link && /^\/(orders|jobs|looking-for|delivery)\//.test(m.system_link) && (
                    <Link href={m.system_link} className="mt-1 inline-flex min-h-9 items-center rounded-lg bg-white px-3 text-xs font-bold text-brand hover:bg-brand-soft">
                      {t(isOrder ? "sys.open_order" : m.system_kind.startsWith("request.") ? "sys.open_request" : m.system_kind.startsWith("delivery.") ? "sys.open_delivery" : "sys.open_application")} →
                    </Link>
                  )}
                  <span className="mt-1 block text-[10px] text-muted-foreground">{stamp(m.created_at)}</span>
                </div>
              </li>
            );
          }
          const hint = !mine ? scamHint(m.body) : null;
          return (
            <li key={m.client_id ?? m.id} className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
              <div className={cn("max-w-[80%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm", mine ? "rounded-br-sm bg-brand text-white" : "rounded-bl-sm bg-muted text-foreground", m.status === "failed" && "opacity-70")}>
                {m.body}
                <span className={cn("mt-1 block text-[10px]", mine ? "text-white/70" : "text-muted-foreground")}>
                  {m.status === "sending" ? t("chat.sending") : m.status === "failed" ? t("chat.not_sent") : stamp(m.created_at)}
                  {mine && !m.status ? (m.read_at ? ` · ✓✓ ${t("chat.seen")}` : ` · ✓ ${t("chat.sent")}`) : ""}
                </span>
              </div>
              {mine && m.status === "failed" && (
                <button type="button" onClick={() => retry(m)} className="mt-1 min-h-11 px-2 text-xs font-bold text-danger underline">{t("chat.retry")}</button>
              )}
              {hint && (
                <p role="note" className="mt-1 max-w-[80%] rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                  ⚠️ {t(hint === "secret" ? "chat.scam_secret" : "chat.scam_payment")}
                </p>
              )}
              {!mine && kind === "shop" && !m.id.startsWith("local-") && (
                <div className="mt-0.5 text-[11px]"><ReportButton targetType="message" targetId={m.id} userId={me} /></div>
              )}
            </li>
          );
        })}
      </ul>
      {error && (
        <p role="alert" className="px-3 pb-1 text-xs font-medium text-danger">
          {error}
        </p>
      )}
      {kind !== "job" && !messages.some((m) => m.sender_id === me) && (
        <div className="flex flex-wrap gap-2 px-3 pb-2" aria-label={t("chat.qr_label")}>
          {(["chat.qr1", "chat.qr2", "chat.qr3", "chat.qr4"] as const).map((k) => (
            <button key={k} type="button" onClick={() => setText(t(k))} className="rounded-full border border-brand/30 bg-brand-soft px-3 py-1.5 text-xs font-semibold text-brand-dark hover:bg-brand-soft/70">
              {t(k)}
            </button>
          ))}
        </div>
      )}
      {canSend ? (
        <form onSubmit={send} className="flex items-end gap-2 border-t border-border p-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              // Enter sends on a computer; on a phone Enter makes a new line and the Send button sends.
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing && window.matchMedia("(pointer: fine)").matches) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            rows={1}
            maxLength={2000}
            placeholder={t("chat.placeholder")}
            aria-label={t("chat.placeholder")}
            className="max-h-40 min-h-11 flex-1 resize-none rounded-2xl border border-border px-4 py-2.5 text-base [field-sizing:content] focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-sky/40"
          />
          <button
            type="submit"
            disabled={!text.trim()}
            aria-label={t("chat.send")}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-accent text-brand-dark disabled:opacity-50"
          >
            <Send size={18} aria-hidden />
          </button>
        </form>
      ) : (
        <p role="status" className="border-t border-border p-3 text-center text-sm text-muted-foreground">
          {iBlocked && other ? t("chat.you_blocked", { name: other.name }) : t("chat.cant_reply")}
        </p>
      )}
      {other && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-3 py-2 text-sm">
          {iBlocked ? (
            <button type="button" onClick={() => toggleBlock(false)} className="min-h-11 font-semibold text-brand underline">{t("chat.unblock", { name: other.name })}</button>
          ) : confirmBlock ? (
            <span className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-muted-foreground">{t("chat.block_explain")}</span>
              <button type="button" onClick={() => toggleBlock(true)} className="min-h-11 rounded-xl bg-danger px-3 font-semibold text-white">{t("chat.block_yes")}</button>
              <button type="button" onClick={() => setConfirmBlock(false)} className="min-h-11 px-2 underline">{t("common.cancel")}</button>
            </span>
          ) : (
            <button type="button" onClick={() => setConfirmBlock(true)} className="min-h-11 font-semibold text-muted-foreground underline">{t("chat.block", { name: other.name })}</button>
          )}
          <ReportButton targetType="user" targetId={other.id} userId={me} />
          <ChatSoundToggle className="ml-auto" />
        </div>
      )}
      {!other && (
        <div className="flex justify-end border-t border-border px-3 py-1">
          <ChatSoundToggle />
        </div>
      )}
    </div>
  );
}
