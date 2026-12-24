import { FlameChatLinks } from "@/components/FlameChatLinks";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { ProposeDealForm } from "@/components/deals/deal-forms";
import { ChatThread, type ChatMessage } from "@/components/chat/chat-thread";
import { CHAT_COLS, CHAT_COLS_V3 } from "@/lib/chat-columns";
import type { Reaction } from "@/components/chat/chat-extras";
import type { SupabaseClient } from "@supabase/supabase-js";
import { priceLabel } from "@/lib/format";
import { getChatT } from "@/lib/i18n/server";
import { ChatWordsProvider } from "@/lib/i18n/client";
import { chatWords } from "@/lib/i18n/chat";
import { ChatLangPicker } from "@/components/chat/chat-language";
import { firstThumb } from "@/lib/images";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Chat" };

export default function ThreadPage(props: PageProps<"/messages/[id]">) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-muted" />}>
      <Thread params={props.params} />
    </Suspense>
  );
}

async function Thread({ params }: Pick<PageProps<"/messages/[id]">, "params">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  // Phase 6: chat words in the member's chat language (English, Taglish or Bisaya).
  const { t, chatLang } = await getChatT();
  const translateOn = Boolean(process.env.GOOGLE_TRANSLATE_API_KEY);
  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  const me = claims?.claims?.sub as string;

  const { data: convo } = await supabase
    .from("conversations")
    .select(
      `id, buyer_id, stores!inner ( id, name, slug, owner_id ),
       listings ( id, title, price_type, price_min, price_max, unit, listing_images ( path, position ) )`,
    )
    .eq("id", id)
    .maybeSingle();
  if (!convo) notFound();

  // Phase 3 (20261224000001): replies, edits and files. Before that update these columns are missing: read again with
  // the older columns, and the screen works as before without the extras.
  const db = supabase as unknown as SupabaseClient;
  const v3 = await db.from("messages").select(CHAT_COLS_V3).eq("conversation_id", id)
    .order("created_at", { ascending: false }) // newest 200, shown oldest-first
    .limit(200);
  const comforts = !v3.error;
  const msgs = (comforts ? v3.data : (await db.from("messages").select(CHAT_COLS).eq("conversation_id", id)
    .order("created_at", { ascending: false }).limit(200)).data) as ChatMessage[] | null;
  const { data: reacts } = comforts
    ? await db.from("chat_reactions").select("message_id, user_id, emoji").eq("conversation_id", id).limit(1000)
    : { data: null };

  const iAmSeller = convo.stores.owner_id === me;
  let title = convo.stores.name;
  if (iAmSeller) {
    const { data: buyer } = await supabase.from("public_profiles").select("display_name").eq("id", convo.buyer_id).maybeSingle();
    title = buyer?.display_name ?? t("chat.buyer");
  }
  const listing = convo.listings;
  // Block and Report the person on the other side (FLAME PH Chat, Phase 1). Before that database update these reads
  // fail quietly and the chat works as before.
  const otherId = iAmSeller ? convo.buyer_id : convo.stores.owner_id;
  const [{ data: myBlock }, { data: eitherBlock }] = await Promise.all([
    supabase.from("user_blocks").select("blocked_id").eq("blocker_id", me).eq("blocked_id", otherId).maybeSingle(),
    supabase.rpc("is_blocked_between", { a: me, b: otherId }),
  ]);

  return (
    <ChatWordsProvider words={chatWords(chatLang)}>
    <div className="mx-auto max-w-2xl space-y-3">
      <div className="flex items-center gap-2">
        <Link href="/messages" className="text-sm font-semibold text-brand hover:underline">
          ← {t("nav.messages")}
        </Link>
        <h1 className="truncate text-lg font-bold text-brand-dark">{title}</h1>
        {!iAmSeller && (
          <Link href={`/store/${convo.stores.slug}`} className="ml-auto text-sm text-brand hover:underline">
            {t("chat.view_store")}
          </Link>
        )}
      </div>

      {listing && (
        <Link href={`/listing/${listing.id}`} className="flex items-center gap-3 rounded-2xl border border-border bg-white p-2 hover:bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={firstThumb(listing.listing_images)} alt="" width={56} height={56} className="h-14 w-14 rounded-xl object-cover" />
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold">{listing.title}</p>
            <p className="text-sm font-bold text-brand-dark">{priceLabel(listing, t)}</p>
          </div>
        </Link>
      )}

      <Suspense fallback={null}>
        <FlameChatLinks kind="shop" id={convo.id} me={me} other={otherId} blocked={eitherBlock === true} chatLang={chatLang} />
      </Suspense>
      {iAmSeller && <ProposeDealForm conversationId={convo.id} />}
      {iAmSeller && (
        <Link href={`/buyer/${convo.buyer_id}`} className="block text-sm font-semibold text-brand hover:underline">
          {t("chat.buyer_sheet")}
        </Link>
      )}
      <ChatThread conversationId={convo.id} me={me} initial={(msgs ?? []).reverse()}
        other={{ id: otherId, name: title, iBlocked: !!myBlock, blocked: eitherBlock === true }}
        comforts={comforts} initialReactions={(reacts ?? []) as Reaction[]}
        translate={translateOn ? { lang: chatLang } : undefined} />
      <ChatLangPicker lang={chatLang} translate={translateOn} />
      {!iAmSeller && (
        <section aria-labelledby="next-h" className="rounded-2xl border border-border bg-white p-3">
          <h2 id="next-h" className="text-sm font-bold text-brand-dark">{t("chat.next_title")}</h2>
          <ol className="mt-2 space-y-1.5 text-sm">
            {(["chat.next1", "chat.next2", "chat.next3", "chat.next4"] as const).map((k, i) => (
              <li key={k} className="flex gap-2">
                <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-brand text-xs font-bold text-white">{i + 1}</span>
                <span>{t(k)}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      <nav aria-label={t("chat.next_title")} className="flex flex-wrap gap-2 text-sm font-semibold">
        {listing && <Link href={`/listing/${listing.id}`} className="rounded-xl border border-border bg-white px-3 py-2 text-brand hover:bg-muted">{t("chat.go_item")}</Link>}
        <Link href="/orders" className="rounded-xl border border-border bg-white px-3 py-2 text-brand hover:bg-muted">{t("chat.go_orders")}</Link>
        <Link href="/messages" className="rounded-xl border border-border bg-white px-3 py-2 text-brand hover:bg-muted">{t("chat.go_inbox")}</Link>
        <Link href="/" className="rounded-xl bg-brand px-3 py-2 text-white hover:bg-brand-dark">{t("chat.go_browse")}</Link>
      </nav>
      <p className="rounded-xl bg-brand-soft p-3 text-xs text-brand-dark">{t("safety.tip")} {t("safe.body")}</p>
    </div>
    </ChatWordsProvider>
  );
}
