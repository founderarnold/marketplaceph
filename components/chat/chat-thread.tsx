"use client";

import { Paperclip, Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { setChatBlock } from "@/app/actions/engage";
import { ChatSoundToggle, OPEN_CHAT } from "@/components/chat/chat-sounds";
import { ReportButton } from "@/components/listing/engage-buttons";
import { TranslateButton } from "@/components/chat/chat-language";
import type { ChatLang } from "@/lib/chat-translate";
import { useT } from "@/lib/i18n/client";
import { playChatSound } from "@/lib/chat-sound";
import { attachmentLabel, EDIT_MINUTES, FILE_MAX, forgetChatFile, kindFor, shrinkPhoto, uploadChatFile, type AttachmentKind } from "@/lib/chat-media";
import { AttachmentView, MessageMenu, ReactionChips, ReplyQuote, VoiceRecorder, type Reaction } from "@/components/chat/chat-extras";
import { scamHint } from "@/lib/scam-check";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { CHAT_COLS, CHAT_COLS_V3 } from "@/lib/chat-columns";
import type { SupabaseClient } from "@supabase/supabase-js";

/** "3:45 PM" today, "Oct 12, 3:45 PM" on older days. */
// Fixed to Philippine time so the server render and the browser agree (no hydration mismatch, no UTC times).
const TZ = "Asia/Manila";
const dayOf = (d: Date) => d.toLocaleDateString("en-PH", { timeZone: TZ });
function stamp(iso: string) {
  const d = new Date(iso);
  const today = dayOf(d) === dayOf(new Date());
  return d.toLocaleString("en-PH", today ? { timeZone: TZ, hour: "numeric", minute: "2-digit" } : { timeZone: TZ, month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}


/** Tells this site's server that the chat changed, so FLAME PH's one inbox is updated. Survives leaving the page. */
function tellFlameNow(kind: "shop" | "job", id: string) {
  try {
    void fetch("/api/chat/changed", { method: "POST", keepalive: true, headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, id }) }).catch(() => {});
  } catch { /* FLAME PH is a nice-to-have here */ }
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
  // Phase 3 (20261224000001), shop chats only. Missing before that database update.
  image_path?: string | null;
  reply_to?: string | null; edited_at?: string | null; removed_at?: string | null;
  attachment_kind?: AttachmentKind | null; attachment_name?: string | null; attachment_seconds?: number | null;
  /** Only on this phone: still sending, or failed (with Retry). */
  status?: "sending" | "failed";
  /** Only on this phone: the file to upload when sending, and a preview of it. */
  upload?: Pending;
  localUrl?: string;
};
type Pending = { blob: Blob; kind: AttachmentKind; name: string | null; seconds: number | null; localUrl: string };

const HINTS: Record<string, string> = { attachment_missing: "chat.err_attachment", edit_too_late: "chat.err_edit_late", under_review: "chat.err_under_review", not_found: "common.error", empty: "common.error" };

const newId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID()
  : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (Number(c) ^ (Math.random() * 16) >> (Number(c) / 4)).toString(16)));

export function ChatThread({
  conversationId,
  me,
  initial,
  kind = "shop",
  other,
  comforts = false,
  initialReactions = [],
  translate,
}: {
  conversationId: string;
  me: string;
  initial: ChatMessage[];
  /** "shop" = buyer ⇄ seller, "job" = job applicant ⇄ employer (the id is then the job thread id). */
  kind?: "shop" | "job";
  /** The person on the other side, for Block and Report (FLAME PH Chat, Phase 1). */
  other?: { id: string; name: string; iBlocked: boolean; blocked: boolean };
  /** True once the Phase 3 database update is there (shop chats): files, reply, react, edit, remove. */
  comforts?: boolean;
  initialReactions?: Reaction[];
  /** Phase 6: shows "Translate" under the other person's messages (shop chats only, when the site has a key). */
  translate?: { lang: ChatLang };
}) {
  const table = kind === "job" ? "job_messages" : "messages";
  const keyCol = kind === "job" ? "thread_id" : "conversation_id";
  const { t } = useT();
  const [supabase] = useState(() => createClient());
  // Phase 3 tables and columns are not in the generated types until the database update is applied.
  const db = supabase as unknown as SupabaseClient;
  const [messages, setMessages] = useState<ChatMessage[]>(initial);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [iBlocked, setIBlocked] = useState(other?.iBlocked ?? false);
  const [blocked, setBlocked] = useState(other?.blocked ?? false);
  const [confirmBlock, setConfirmBlock] = useState(false);
  const list = useRef<HTMLUListElement>(null);
  const extras = comforts && kind === "shop";
  const [reactions, setReactions] = useState<Reaction[]>(initialReactions);
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [editing, setEditing] = useState<ChatMessage | null>(null);
  const [menuFor, setMenuFor] = useState<string | null>(null);
  const [menuAt, setMenuAt] = useState(0);
  const [pending, setPending] = useState<Pending | null>(null);
  const [recording, setRecording] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const textBeforeEdit = useRef("");
  const channelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);
  const hintText = (h?: string) => (h && HINTS[h] ? t(HINTS[h]) : t("common.error"));
  const draftKey = `mph_draft_${conversationId}`;
  // One inbox (Phase 2): after a send or a read, let FLAME PH know so this chat's row there is right. Sends are bunched
  // up (a burst of messages makes one call); a read goes at once, so "All chats" on FLAME PH drops the number right
  // away. Sent with keepalive, and anything still waiting goes when the page is left (owner, 23 Dec 2026: leaving
  // quickly used to lose the call and the unread number stayed up).
  const flameTimer = useRef<number | undefined>(undefined);
  const tellFlame = useRef<(now?: boolean) => void>(() => {});
  useEffect(() => {
    let waiting = false;
    const send = () => { waiting = false; window.clearTimeout(flameTimer.current); tellFlameNow(kind === "job" ? "job" : "shop", conversationId); };
    tellFlame.current = (now?: boolean) => {
      window.clearTimeout(flameTimer.current);
      if (now) return send();
      waiting = true;
      flameTimer.current = window.setTimeout(send, 1500);
    };
    const flush = () => { if (waiting) send(); };
    window.addEventListener("pagehide", flush);
    return () => { flush(); window.removeEventListener("pagehide", flush); };
  }, [kind, conversationId]);

  // The half-written message stays on this phone until it is sent.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the saved draft lives on this phone only, so it is read after the page opens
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
    const markRead = () => (kind === "job" ? supabase.rpc("mark_job_thread_read", { p_thread: conversationId }) : supabase.rpc("mark_conversation_read", { p_conv: conversationId })).then(() => tellFlame.current(true));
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
      // Edited or removed by the sender (Phase 3).
      .on("postgres_changes", { event: "UPDATE", schema: "public", table, filter: `${keyCol}=eq.${conversationId}` }, (payload) => {
        const m = payload.new as ChatMessage;
        setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, body: m.body, read_at: m.read_at, edited_at: m.edited_at, removed_at: m.removed_at, image_path: m.image_path, attachment_kind: m.attachment_kind } : x)));
        if (m.removed_at) setReactions((r) => r.filter((x) => x.message_id !== m.id));
      })
      // Reactions are not sent over Realtime; the other person says "I reacted" and this screen reads them again.
      .on("broadcast", { event: "reacted" }, () => {
        void db.from("chat_reactions").select("message_id, user_id, emoji").eq("conversation_id", conversationId).limit(1000)
          .then(({ data }) => { if (data) setReactions(data as Reaction[]); });
      })
      .subscribe();
    channelRef.current = channel;
    return () => {
      supabase.removeChannel(channel);
    };
  }, [conversationId, me, supabase, db, kind, table, keyCol]);

  // Scroll only the message list (scrollIntoView would also scroll the whole page on every message).
  useEffect(() => {
    if (list.current) list.current.scrollTop = list.current.scrollHeight;
  }, [messages.length]);

  // From a search result (#m-<id>): show that message once, inside the list.
  useEffect(() => {
    const el = window.location.hash.startsWith("#m-") ? document.getElementById(window.location.hash.slice(1)) : null;
    if (el && list.current) list.current.scrollTop += el.getBoundingClientRect().top - list.current.getBoundingClientRect().top - list.current.clientHeight / 3;
  }, []);

  const cols = extras ? CHAT_COLS_V3 : CHAT_COLS;
  async function deliver(m: ChatMessage) {
    let path = m.image_path ?? null;
    // Upload the file first (once): a Retry after a failed send reuses the stored file.
    if (m.upload && !path) {
      const up = await uploadChatFile(db, me, m.upload.blob, { name: m.upload.name ?? undefined, seconds: m.upload.seconds ?? undefined }).catch(() => ({ ok: false as const, code: "failed" }));
      if (!up.ok) {
        setMessages((prev) => prev.map((x) => (x.client_id === m.client_id ? { ...x, status: "failed" } : x)));
        return setError(t(up.code === "file_too_big" ? "chat.err_too_big" : up.code === "file_type" ? "chat.err_file_type" : "chat.err_attachment"));
      }
      path = up.attachment.path;
      setMessages((prev) => prev.map((x) => (x.client_id === m.client_id ? { ...x, image_path: path } : x)));
    }
    const row: Record<string, unknown> = { sender_id: me, body: m.body as string, client_id: m.client_id as string };
    if (extras) {
      if (m.reply_to) row.reply_to = m.reply_to;
      if (path) Object.assign(row, { image_path: path, attachment_kind: m.attachment_kind ?? "image", attachment_name: m.attachment_name ?? null, attachment_seconds: m.attachment_seconds ?? null });
    }
    let { data, error } =
      kind === "job"
        ? await db.from("job_messages").insert({ ...row, thread_id: conversationId }).select(cols).single()
        : await db.from("messages").insert({ ...row, conversation_id: conversationId }).select(cols).single();
    // Saved on an earlier try (same client id): use that message instead of making a second one.
    if (error?.code === "23505") {
      ({ data, error } = await db.from(kind === "job" ? "job_messages" : "messages").select(cols).eq("sender_id", me).eq("client_id", m.client_id as string).single());
    }
    if (error || !data) {
      console.error("chat send failed", error?.code, error?.message);
      if (error?.hint === "blocked") setBlocked(true);
      // Rules written for people (too fast, blocked, account restricted) are shown as they are; anything else shows a short code.
      const msg = !error ? t("common.error") : error.message.includes("too fast") ? t("chat.too_fast") : error.hint && HINTS[error.hint] ? hintText(error.hint) : error.code === "P0001" ? error.message : t("chat.err_code", { code: error.code || "?" });
      setMessages((prev) => prev.map((x) => (x.client_id === m.client_id ? { ...x, status: "failed" } : x)));
      return setError(msg);
    }
    tellFlame.current();
    playChatSound("sent");
    const saved = { ...(data as unknown as ChatMessage), localUrl: m.localUrl };
    setMessages((prev) => {
      const i = prev.findIndex((x) => x.id === saved.id || x.client_id === m.client_id);
      if (i < 0) return [...prev, saved];
      const next = [...prev];
      next[i] = saved;
      return next;
    });
  }

  function sendItem(body: string, file: Pending | null) {
    setError(null);
    const m: ChatMessage = {
      id: `local-${newId()}`, client_id: newId(), sender_id: me, body: body.slice(0, 2000), created_at: new Date().toISOString(), read_at: null, status: "sending",
      reply_to: replyTo?.id ?? null,
      ...(file ? { upload: file, localUrl: file.localUrl, attachment_kind: file.kind, attachment_name: file.name, attachment_seconds: file.seconds } : {}),
    };
    setMessages((prev) => [...prev, m]);
    setReplyTo(null);
    void deliver(m);
  }

  function send(e: React.FormEvent) {
    e.preventDefault();
    if (editing) { void saveEdit(); return; }
    const typed = text.trim();
    if (!typed && !pending) return;
    const file = pending;
    setText("");
    setPending(null);
    sendItem(typed || (file ? attachmentLabel(file.kind, file.name, file.seconds) : ""), file);
  }

  async function onPick(e: React.ChangeEvent<HTMLInputElement>) {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f) return;
    const k = kindFor(f.type);
    if (!k || k === "voice") return setError(t("chat.err_file_type"));
    const blob = k === "image" ? await shrinkPhoto(f) : f;
    if (blob.size > FILE_MAX) return setError(t("chat.err_too_big"));
    setError(null);
    if (pending) URL.revokeObjectURL(pending.localUrl);
    setPending({ blob, kind: k, name: k === "pdf" ? f.name : null, seconds: null, localUrl: URL.createObjectURL(blob) });
  }
  const dropPending = () => { if (pending) URL.revokeObjectURL(pending.localUrl); setPending(null); };
  const onVoice = (blob: Blob, seconds: number) => sendItem(attachmentLabel("voice", null, seconds), { blob, kind: "voice", name: null, seconds, localUrl: URL.createObjectURL(blob) });

  async function react(m: ChatMessage, emoji: string | null) {
    setMenuFor(null);
    const before = reactions;
    setReactions((r) => [...r.filter((x) => !(x.message_id === m.id && x.user_id === me)), ...(emoji ? [{ message_id: m.id, user_id: me, emoji }] : [])]);
    const { error } = await db.rpc("react_chat_message", { p_message: m.id, p_emoji: emoji });
    if (error) { setReactions(before); return setError(hintText((error as { hint?: string }).hint)); }
    void channelRef.current?.send({ type: "broadcast", event: "reacted", payload: { u: me } });
  }
  function startEdit(m: ChatMessage) {
    setMenuFor(null); setReplyTo(null);
    textBeforeEdit.current = text;
    setEditing(m); setText(m.body ?? "");
  }
  const stopEdit = () => { setEditing(null); setText(textBeforeEdit.current); };
  async function saveEdit() {
    const m = editing;
    const body = text.trim();
    if (!m || !body) return;
    if (body === m.body) return stopEdit();
    const { error } = await db.rpc("edit_chat_message", { p_message: m.id, p_body: body });
    if (error) return setError(hintText((error as { hint?: string }).hint));
    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, body, edited_at: new Date().toISOString() } : x)));
    setError(null);
    stopEdit();
  }
  async function remove(m: ChatMessage) {
    setMenuFor(null);
    const { error } = await db.rpc("remove_chat_message", { p_message: m.id });
    if (error) return setError(hintText((error as { hint?: string }).hint));
    if (m.image_path) forgetChatFile(m.image_path);
    setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, body: "Message removed", removed_at: new Date().toISOString(), image_path: null, attachment_kind: null } : x)));
    setReactions((r) => r.filter((x) => x.message_id !== m.id));
    if (editing?.id === m.id) stopEdit();
  }
  const jumpTo = (id: string) => {
    const el = document.getElementById(`m-${id}`);
    if (el && list.current) list.current.scrollBy({ top: el.getBoundingClientRect().top - list.current.getBoundingClientRect().top - list.current.clientHeight / 3, behavior: "smooth" });
  };
  const byId = new Map(messages.map((m) => [m.id, m]));
  const quoteText = (q?: ChatMessage) => (!q ? t("chat.earlier_message") : q.removed_at ? t("chat.removed") : q.body ?? "");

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
          const gone = Boolean(m.removed_at);
          const hint = !mine && !gone ? scamHint(m.body) : null;
          const fileKind = !gone ? (m.attachment_kind ?? (m.image_path ? "image" : null)) : null;
          const hasFile = Boolean(fileKind && (m.image_path || m.localUrl));
          const caption = hasFile && m.body === attachmentLabel(fileKind!, m.attachment_name, m.attachment_seconds) ? null : m.body;
          const quoted = m.reply_to ? byId.get(m.reply_to) : undefined;
          const myReaction = reactions.find((r) => r.message_id === m.id && r.user_id === me)?.emoji;
          const canMenu = extras && canSend && !m.status && !m.id.startsWith("local-") && !gone;
          return (
            <li key={m.client_id ?? m.id} className={cn("flex flex-col", mine ? "items-end" : "items-start")}>
              <div id={`m-${m.id}`} className={cn("relative flex max-w-[80%] flex-col gap-1", mine ? "items-end" : "items-start")}>
              {m.reply_to && !gone && <ReplyQuote who={quoted ? (quoted.sender_id === me ? t("chat.you") : (other?.name ?? "")) : t("chat.reply")} text={quoteText(quoted)} onJump={quoted ? () => jumpTo(quoted.id) : undefined} />}
              {hasFile && (
                <div className={cn(m.status === "failed" && "opacity-70")}>
                  <AttachmentView supabase={db} path={m.image_path} localUrl={m.localUrl} kind={fileKind!} name={m.attachment_name} seconds={m.attachment_seconds} mine={mine} />
                </div>
              )}
              <div className={cn("whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm", gone ? "bg-muted italic text-muted-foreground" : mine ? "rounded-br-sm bg-brand text-white" : "rounded-bl-sm bg-muted text-foreground", m.status === "failed" && "opacity-70")}>
                {caption !== null && (gone ? t("chat.removed") : m.body)}
                <span className={cn("mt-1 block text-[10px]", mine && !gone ? "text-white/70" : "text-muted-foreground")}>
                  {m.status === "sending" ? t("chat.sending") : m.status === "failed" ? t("chat.not_sent") : stamp(m.created_at)}
                  {m.edited_at && !gone ? ` · ${t("chat.edited")}` : ""}
                  {mine && !m.status ? (m.read_at ? ` · ✓✓ ${t("chat.seen")}` : ` · ✓ ${t("chat.sent")}`) : ""}
                </span>
              </div>
              {!gone && <ReactionChips list={reactions.filter((r) => r.message_id === m.id)} me={me} onTap={(e) => { if (extras) void react(m, e === myReaction ? null : e); }} />}
              {canMenu && (
                <button type="button" onClick={() => { setMenuAt(Date.now()); setMenuFor(menuFor === m.id ? null : m.id); }} aria-haspopup="menu" aria-expanded={menuFor === m.id}
                  aria-label={t("chat.options")} className="-my-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-full text-base font-bold text-muted-foreground hover:bg-muted">⋯</button>
              )}
              {menuFor === m.id && (
                <MessageMenu mine={mine} canEdit={mine && !hasFile && menuAt - new Date(m.created_at).getTime() < EDIT_MINUTES * 60_000} canRemove={mine} myReaction={myReaction}
                  onReact={(e) => void react(m, e)} onReply={() => { setMenuFor(null); setEditing(null); setReplyTo(m); }}
                  onCopy={() => { setMenuFor(null); void navigator.clipboard?.writeText(m.body ?? ""); }}
                  onEdit={() => startEdit(m)} onRemove={() => void remove(m)} onClose={() => setMenuFor(null)} />
              )}
              </div>
              {mine && m.status === "failed" && (
                <button type="button" onClick={() => retry(m)} className="mt-1 min-h-11 px-2 text-xs font-bold text-danger underline">{t("chat.retry")}</button>
              )}
              {hint && (
                <p role="note" className="mt-1 max-w-[80%] rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                  ⚠️ {t(hint === "secret" ? "chat.scam_secret" : "chat.scam_payment")}
                </p>
              )}
              {translate && kind === "shop" && !mine && !gone && caption && !m.status && !m.id.startsWith("local-") && (
                <TranslateButton messageId={m.id} lang={translate.lang} site="MarketplacePH" />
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
      {canSend && (replyTo || editing || pending) && (
        <div className="space-y-1 border-t border-border px-2 pt-2">
          {replyTo && <ReplyQuote who={t("chat.replying_to", { name: replyTo.sender_id === me ? t("chat.you") : (other?.name ?? "") })} text={quoteText(replyTo)} onClose={() => setReplyTo(null)} />}
          {editing && <ReplyQuote who={t("chat.editing")} text={editing.body ?? ""} onClose={stopEdit} />}
          {pending && (
            <div className="flex items-center gap-2 rounded-xl bg-muted p-2 text-sm">
              {pending.kind === "image"
                // eslint-disable-next-line @next/next/no-img-element -- local preview of the picked photo
                ? <img src={pending.localUrl} alt="" className="h-14 w-14 rounded-lg object-cover" />
                : <span aria-hidden className="text-2xl">📄</span>}
              <span className="min-w-0 flex-1 truncate font-semibold">{pending.kind === "image" ? t("chat.photo") : pending.name}</span>
              <button type="button" onClick={dropPending} aria-label={t("chat.file_drop")} className="grid min-h-11 min-w-11 place-items-center">✕</button>
            </div>
          )}
        </div>
      )}
      {canSend ? (
        <form onSubmit={send} className="relative flex items-end gap-2 border-t border-border p-2">
          {extras && !editing && !recording && (
            <>
              <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif,application/pdf" className="sr-only" tabIndex={-1} aria-hidden onChange={onPick} />
              <button type="button" onClick={() => fileRef.current?.click()} aria-label={t("chat.attach")}
                className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-brand hover:bg-muted"><Paperclip size={20} aria-hidden /></button>
            </>
          )}
          <textarea
            hidden={recording}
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
          {extras && !editing && !pending && !text.trim() && <VoiceRecorder onDone={onVoice} onRecording={setRecording} onError={(c) => setError(t(c === "mic_blocked" ? "chat.err_mic" : "chat.err_file_type"))} />}
          {!recording && (
          <button
            type="submit"
            disabled={!text.trim() && !pending}
            aria-label={editing ? t("chat.save_edit") : t("chat.send")}
            className="grid h-11 min-w-11 shrink-0 place-items-center rounded-full bg-accent px-2 text-sm font-bold text-brand-dark disabled:opacity-50"
          >
            {editing ? t("chat.save") : <Send size={18} aria-hidden />}
          </button>
          )}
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
