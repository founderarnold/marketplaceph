import "server-only";
import { createAdminClient } from "@/lib/supabase/server";
import { hubCall, ssoEnabled } from "@/lib/flame-sso";
import { chatReportProblem, chatRow, type ChatKind, type ChatSide } from "@/lib/chat-inbox";

/**
 * FLAME PH Chat, Phase 2 (one inbox): tells flameph.org that a chat changed, so it shows in each person's list at
 * flameph.org/messages with the right unread count. Sends only who, which chat, a title, the other side's name, the
 * unread count and when it last changed. Never the messages themselves.
 * Only people who signed in with FLAME PH (they have a FLAME PH code, app_metadata.flame_sub) are reported.
 * Never throws: chat works the same if FLAME PH can't be reached.
 */
export async function reportChat(kind: ChatKind, id: string): Promise<void> {
  try {
    if (!ssoEnabled()) return;
    const threads = await chatThreads(createAdminClient(), kind, id);
    if (threads.length) await sendChatRows(threads);
  } catch {
    /* FLAME PH is a nice-to-have here */
  }
}

/**
 * Sends one member's own chats, with their exact unread counts, to flameph.org/messages (owner, 23 Dec 2026: "users
 * have replied already but the unread messages are still up"). Runs after this member's Messages or Job messages list
 * is shown, so a count that went wrong on the way (a page closed before the chat screen told FLAME PH, a reply sent
 * from another screen, an automatic order message) is put right the next time they look. Only their own side; at most
 * 20 chats, newest first, in one call. Never throws.
 */
export async function syncMyChats(userId: string, kind: ChatKind, ids: string[]): Promise<void> {
  try {
    if (!ssoEnabled() || !ids.length) return;
    const admin = createAdminClient();
    const threads = [];
    for (const id of ids.slice(0, 20)) threads.push(...(await chatThreads(admin, kind, id, userId)));
    if (threads.length) await sendChatRows(threads);
  } catch {
    /* FLAME PH is a nice-to-have here */
  }
}

/** The rows for one chat: both sides, or only `onlyUser`'s. Only people who signed in with FLAME PH have a row. */
async function chatThreads(admin: Admin, kind: ChatKind, id: string, onlyUser?: string) {
  const all = kind === "shop" ? await shopSides(admin, id) : await jobSides(admin, id);
  const sides = onlyUser ? all.filter((s) => s.userId === onlyUser) : all;
  if (!sides.length) return [];
  // Typed per table (the two tables name their chat column differently).
  const rows = () => (kind === "shop"
    ? admin.from("messages").select("created_at").eq("conversation_id", id)
    : admin.from("job_messages").select("created_at").eq("thread_id", id));
  const unreadFor = (userId: string) => (kind === "shop"
    ? admin.from("messages").select("id", { count: "exact", head: true }).eq("conversation_id", id)
    : admin.from("job_messages").select("id", { count: "exact", head: true }).eq("thread_id", id)
  ).neq("sender_id", userId).is("read_at", null);
  const { data: last } = await rows().order("created_at", { ascending: false }).limit(1).maybeSingle();
  if (!last) return []; // nothing said yet
  const threads = [];
  for (const side of sides) {
    const { data: u } = await admin.auth.admin.getUserById(side.userId);
    const sub = (u?.user?.app_metadata as { flame_sub?: unknown } | undefined)?.flame_sub;
    if (typeof sub !== "string") continue;
    const { count } = await unreadFor(side.userId);
    threads.push(chatRow(kind, id, side, sub, count ?? 0, last.created_at as string));
  }
  return threads;
}

type Admin = ReturnType<typeof createAdminClient>;

/**
 * Sends chat rows to FLAME PH's one inbox and writes one server log line when any of them did not arrive (owner, 24 Dec
 * 2026: "write down every chat report that fails, and why"). Only chat ids and FLAME PH's answer: never names, titles or
 * message text.
 */
async function sendChatRows(rows: { ref: string }[]): Promise<void> {
  const res = (await hubCall("/api/ecosystem/chat-threads", "chat-thread", { threads: rows }, 5000)) as { results?: { ref?: string; result?: string }[] } | null;
  const problem = chatReportProblem(rows.map((r) => r.ref), res);
  if (problem) console.error(problem);
}

async function shopSides(admin: Admin, id: string): Promise<ChatSide[]> {
  const { data: c } = await admin.from("conversations")
    .select("id, buyer_id, stores!inner ( name, owner_id ), listings ( title )").eq("id", id).maybeSingle();
  if (!c) return [];
  const { data: buyer } = await admin.from("public_profiles").select("display_name").eq("id", c.buyer_id).maybeSingle();
  const about = c.listings?.title ?? c.stores.name;
  return [
    { userId: c.buyer_id, title: about, other: c.stores.name, business: false, pathId: c.id },
    { userId: c.stores.owner_id, title: about, other: buyer?.display_name ?? "Buyer", business: true, pathId: c.id },
  ];
}

async function jobSides(admin: Admin, id: string): Promise<ChatSide[]> {
  const { data: t } = await admin.from("job_threads")
    .select("id, application_id, employer_id, applicant_id, job_applications!inner ( job_posts!inner ( title, company_name ) )").eq("id", id).maybeSingle();
  if (!t) return [];
  const post = t.job_applications.job_posts;
  const { data: prof } = await admin.from("job_profiles").select("full_name").eq("user_id", t.applicant_id).maybeSingle();
  return [
    { userId: t.applicant_id, title: post.title, other: post.company_name, business: false, pathId: t.application_id },
    { userId: t.employer_id, title: post.title, other: prof?.full_name ?? "Applicant", business: true, pathId: t.application_id },
  ];
}

/** Unread chats everywhere (FLAME PH and the other sites) for the "All chats on FLAME PH" link. 0 when unknown. */
export async function flameUnread(sub: string | null | undefined): Promise<number> {
  if (!sub || !ssoEnabled()) return 0;
  const res = await hubCall<{ unread?: number }>("/api/ecosystem/chat-unread", "chat-unread", { sub }, 2500);
  return typeof res?.unread === "number" ? res.unread : 0;
}
