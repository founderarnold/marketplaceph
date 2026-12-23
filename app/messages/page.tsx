import { PageSkeleton } from "@/components/layout/page-skeleton";
import { ChatSoundToggle } from "@/components/chat/chat-sounds";
import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { timeAgo } from "@/lib/format";
import { getChatT } from "@/lib/i18n/server";
import { ChatLangPicker } from "@/components/chat/chat-language";
import { ChatWordsProvider } from "@/lib/i18n/client";
import { chatWords } from "@/lib/i18n/chat";
import { imageUrl } from "@/lib/images";
import { createClient } from "@/lib/supabase/server";
import { ToolGuide } from "@/components/sell/tool-guide";
import { flameUnread, syncMyChats } from "@/lib/chat-inbox-server";
import { after } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

export const metadata: Metadata = { title: "Messages" };

type Hit = { message_id: string; conversation_id: string; sender_id: string; body: string; created_at: string };

async function InboxPageContent({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "";
  const { t, chatLang } = await getChatT(); // Phase 6: chat words in English, Taglish or Bisaya
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const me = claims?.claims?.sub as string;
  // One inbox (FLAME PH Chat, Phase 2): unread chats on every FLAME PH site, for the "All your chats" link.
  const flameSub = (claims?.claims?.app_metadata as { flame_sub?: unknown } | undefined)?.flame_sub;
  const allUnreadP = flameUnread(typeof flameSub === "string" ? flameSub : null);

  // Name my conversations explicitly (as buyer, or as owner of my stores) so the database uses its indexes
  // instead of checking every conversation on the site against the access rule.
  const { data: myStores } = await supabase.from("stores").select("id").eq("owner_id", me);
  const storeIds = (myStores ?? []).map((s) => s.id);
  const { data: convos } = await supabase
    .from("conversations")
    .select("id, buyer_id, last_message_at, stores!inner ( name, slug, logo_url, owner_id ), listings ( title )")
    .or(storeIds.length ? `buyer_id.eq.${me},store_id.in.(${storeIds.join(",")})` : `buyer_id.eq.${me}`)
    .order("last_message_at", { ascending: false })
    .limit(50);

  const ids = (convos ?? []).map((c) => c.id);
  // One inbox: after the list is sent, put this member's own counts on FLAME PH right (owner, 23 Dec 2026).
  if (typeof flameSub === "string" && me) after(() => syncMyChats(me, "shop", ids));
  const { data: recent } = ids.length
    ? await supabase.from("messages").select("conversation_id, sender_id, body, created_at, read_at, is_system, system_kind").in("conversation_id", ids).order("created_at", { ascending: false }).limit(400)
    : { data: [] };

  // Buyers' display names (public view; no phone/email exposed).
  const buyerIds = [...new Set((convos ?? []).filter((c) => c.stores.owner_id === me).map((c) => c.buyer_id))];
  const { data: buyers } = buyerIds.length ? await supabase.from("public_profiles").select("id, display_name").in("id", buyerIds) : { data: [] };
  const buyerName = new Map((buyers ?? []).map((b) => [b.id, b.display_name]));

  // Search (Phase 3, 20261224000001): the person's own shop chats. Before that update the search box stays hidden.
  const found = await (supabase as unknown as SupabaseClient).rpc("search_my_chats", { p_q: q.length >= 2 ? q : "", p_limit: 30 });
  const canSearch = !found.error;
  const hits = (q.length >= 2 && canSearch ? (found.data ?? []) : []) as Hit[];
  const nameOf = (convId: string) => {
    const c = (convos ?? []).find((x) => x.id === convId);
    if (!c) return t("nav.messages");
    return c.stores.owner_id === me ? (buyerName.get(c.buyer_id) ?? t("chat.buyer")) : c.stores.name;
  };

  const allUnread = await allUnreadP;
  return (
    <ChatWordsProvider words={chatWords(chatLang)}>
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-extrabold text-brand-dark">{t("nav.messages")}</h1>
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm text-muted-foreground">{t("chat.inbox_hint")}</p>
        <ChatSoundToggle className="-my-2 shrink-0" />
      </div>
      <ChatLangPicker lang={chatLang} translate={Boolean(process.env.GOOGLE_TRANSLATE_API_KEY)} />
      {typeof flameSub === "string" && (
        <a href="https://www.flameph.org/messages" className="flex min-h-11 items-center justify-between gap-2 rounded-2xl border border-border bg-white px-4 py-2 text-sm font-semibold text-brand hover:bg-muted">
          <span>{t("chat.all_on_flame")}</span>
          {allUnread > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1.5 text-xs font-bold text-brand-dark" aria-label={t("chat.all_unread", { n: allUnread })}>{allUnread > 99 ? "99+" : allUnread}</span>}
        </a>
      )}
      {canSearch && (
        <form role="search" action="/messages" className="flex gap-2">
          <label htmlFor="chat-q" className="sr-only">{t("chat.search_label")}</label>
          <input id="chat-q" name="q" type="search" defaultValue={q} minLength={2} maxLength={80} placeholder={t("chat.search_placeholder")}
            className="min-h-11 flex-1 rounded-xl border border-border px-3 text-base focus:border-brand focus:outline-none focus:ring-2 focus:ring-brand-sky/40" />
          <button className="min-h-11 rounded-xl bg-brand px-4 text-sm font-semibold text-white hover:bg-brand-dark">{t("chat.search")}</button>
        </form>
      )}
      {canSearch && q.length >= 2 && (
        <section aria-labelledby="hits-h" className="space-y-2">
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="hits-h" className="font-bold text-brand-dark">{hits.length ? t("chat.search_found", { n: hits.length }) : t("chat.search_none", { q })}</h2>
            <Link href="/messages" className="inline-flex min-h-11 items-center text-sm font-semibold text-brand underline">{t("chat.search_clear")}</Link>
          </div>
          {hits.length > 0 && (
            <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white">
              {hits.map((h) => (
                <li key={h.message_id}>
                  <Link href={`/messages/${h.conversation_id}#m-${h.message_id}`} className="block p-3 hover:bg-muted">
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="truncate font-semibold">{nameOf(h.conversation_id)}</span>
                      <time className="shrink-0 text-xs text-muted-foreground">{timeAgo(h.created_at)}</time>
                    </span>
                    <span className="line-clamp-2 text-sm text-muted-foreground">{h.sender_id === me ? `${t("chat.you")}: ` : ""}{h.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <ToolGuide toolKey="messages" t={t} open={(convos ?? []).length === 0} />
      {(convos ?? []).length === 0 ? (
        <p className="rounded-2xl bg-muted p-8 text-center text-muted-foreground">{t("chat.empty")}</p>
      ) : (
        <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-white">
          {(convos ?? []).map((c) => {
            const msgs = (recent ?? []).filter((m) => m.conversation_id === c.id);
            const last = msgs[0];
            const unread = msgs.filter((m) => m.sender_id !== me && !m.read_at).length;
            const iAmSeller = c.stores.owner_id === me;
            const name = iAmSeller ? (buyerName.get(c.buyer_id) ?? t("chat.buyer")) : c.stores.name;
            return (
              <li key={c.id}>
                <Link href={`/messages/${c.id}`} className="flex items-center gap-3 p-3 hover:bg-muted">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={c.stores.logo_url ? imageUrl(c.stores.logo_url, "store-assets") : "/brand/logo-mark.webp"} alt="" className="h-12 w-12 shrink-0 rounded-full border border-border bg-white object-contain" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-2">
                      <p className="truncate font-semibold">{name}</p>
                      <time className="shrink-0 text-xs text-muted-foreground">{timeAgo(c.last_message_at)}</time>
                    </div>
                    {c.listings && <p className="truncate text-xs text-brand">{c.listings.title}</p>}
                    <p className={`truncate text-sm ${unread ? "font-semibold text-foreground" : "text-muted-foreground"}`}>{last?.is_system && last.system_kind ? t(`sys.${last.system_kind}`) : (last?.body ?? t("chat.no_msgs"))}</p>
                  </div>
                  {unread > 0 && <span className="grid h-6 min-w-6 place-items-center rounded-full bg-accent px-1.5 text-xs font-bold text-brand-dark">{unread}</span>}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      <div className="flex flex-wrap gap-2 text-sm font-semibold">
        <Link href="/" className="rounded-xl bg-brand px-3 py-2 text-white hover:bg-brand-dark">{t("chat.inbox_browse")}</Link>
        <Link href="/orders" className="rounded-xl border border-border bg-white px-3 py-2 text-brand hover:bg-muted">{t("chat.go_orders")}</Link>
      </div>
    </div>
    </ChatWordsProvider>
  );
}

export default function InboxPage(props: { searchParams: Promise<{ q?: string | string[] }> }) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <InboxPageContent searchParams={props.searchParams} />
    </Suspense>
  );
}
