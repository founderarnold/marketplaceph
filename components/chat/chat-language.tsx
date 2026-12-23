"use client";
// FLAME PH Chat, Phase 6: the chat language picker and the "Translate" button for one message.
// Same behaviour on flameph.org, MarketplacePH, Manager's Pizza and NegosyoDepot.

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useT } from "@/lib/i18n/client";
import { CHAT_LANG_COOKIE, CHAT_LANGS, languageName, type ChatLang } from "@/lib/chat-translate";
import { cn } from "@/lib/utils";

/** The member's yes to translation, kept on this device only. "always" = don't ask again in business chats. */
export const TRANSLATE_CONSENT_KEY = "flame_chat_translate_consent";
/** Keeps the chat language on this device for a year (all four sites read the same cookie name). */
function saveChatLang(l: ChatLang) {
  document.cookie = `${CHAT_LANG_COOKIE}=${l}; path=/; max-age=31536000; samesite=lax`;
}
const readConsent = () => { try { return localStorage.getItem(TRANSLATE_CONSENT_KEY) === "always"; } catch { return false; } };

/** English / Taglish / Bisaya for chat screens. Saved in a cookie for a year; the page reloads its words. */
export function ChatLangPicker({ lang, translate, className }: { lang: ChatLang; translate?: boolean; className?: string }) {
  const { t } = useT();
  const router = useRouter();
  const [now, setNow] = useState(lang);
  const pick = (l: ChatLang) => {
    setNow(l);
    saveChatLang(l);
    router.refresh();
  };
  return (
    <details className={cn("rounded-2xl border border-border bg-white px-3 text-sm", className)}>
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-2 font-semibold text-brand-dark">
        <span>🌐 {t("chat.lang_label")}: {t(`chat.lang_${now}`)}</span>
        <span aria-hidden className="text-muted-foreground">▾</span>
      </summary>
      <div className="space-y-2 pb-3">
        <div role="group" aria-label={t("chat.lang_label")} className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
          {CHAT_LANGS.map((l) => (
            <button key={l} type="button" aria-pressed={now === l} onClick={() => pick(l)}
              className={cn("min-h-12 rounded-lg px-2 font-semibold", now === l ? "bg-brand text-white" : "text-brand-dark hover:bg-white")}>
              {t(`chat.lang_${l}`)}
            </button>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">{t("chat.lang_hint")}</p>
        {translate && <p className="text-xs text-muted-foreground">{t("chat.translate_note")}</p>}
      </div>
    </details>
  );
}

type View =
  | { s: "idle" } | { s: "ask" } | { s: "busy" }
  | { s: "done"; text: string; from: string | null }
  | { s: "note"; key: string };

const NOTE: Record<string, string> = {
  same: "chat.translate_same", unsafe: "chat.translate_unsafe", off: "chat.translate_off", limit: "chat.translate_limit",
  too_long: "chat.translate_too_long",
};

/**
 * "Translate" under someone else's message. The first time, it explains what is sent and asks; nothing leaves the
 * device until the member taps yes. The original message stays as it is; the translation shows below it.
 */
export function TranslateButton({ messageId, lang, site, endpoint = "/api/chat/translate", align = "start" }: {
  messageId: string; lang: ChatLang; site: string; endpoint?: string; align?: "start" | "end";
}) {
  const { t } = useT();
  const [view, setView] = useState<View>({ s: "idle" });
  const [always, setAlways] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- the yes is kept on this device, so it is read after the page opens
  useEffect(() => { setAlways(readConsent()); }, []);
  // A new chat language: show the button again rather than a translation into the old language.
  // eslint-disable-next-line react-hooks/set-state-in-effect -- resets the view when the language changes
  useEffect(() => { setView({ s: "idle" }); }, [lang]);

  const run = async () => {
    setView({ s: "busy" });
    try {
      const r = await fetch(endpoint, {
        method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ id: messageId, target: lang, consent: true }),
      });
      const j = (await r.json().catch(() => null)) as { ok?: boolean; text?: string; from?: string | null; same?: boolean; code?: string } | null;
      if (j?.ok && j.same) return setView({ s: "note", key: NOTE.same });
      if (j?.ok && typeof j.text === "string") return setView({ s: "done", text: j.text, from: j.from ?? null });
      setView({ s: "note", key: NOTE[j?.code ?? ""] ?? "chat.translate_failed" });
    } catch {
      setView({ s: "note", key: "chat.translate_failed" });
    }
  };
  const tap = () => (always || readConsent() ? void run() : setView({ s: "ask" }));
  const allowAlways = () => { try { localStorage.setItem(TRANSLATE_CONSENT_KEY, "always"); } catch { /* private mode */ } setAlways(true); void run(); };
  const forget = () => { try { localStorage.removeItem(TRANSLATE_CONSENT_KEY); } catch { /* private mode */ } setAlways(false); setView({ s: "note", key: "chat.consent_forgotten" }); };

  const box = "mt-1 w-full max-w-sm rounded-2xl border border-border bg-white p-3 text-left text-sm";
  if (view.s === "ask") {
    return (
      <section role="dialog" aria-label={t("chat.consent_title")} className={box}>
        <h3 className="font-bold text-brand-dark">{t("chat.consent_title")}</h3>
        <p className="mt-1">{t("chat.consent_body", { site })}</p>
        <p className="mt-1 text-xs text-muted-foreground">{t("chat.consent_google")}</p>
        <div className="mt-2 grid gap-2">
          <button type="button" onClick={() => void run()} className="min-h-12 rounded-xl bg-brand px-3 font-semibold text-white">{t("chat.consent_once")}</button>
          <button type="button" onClick={allowAlways} className="min-h-12 rounded-xl border border-brand px-3 font-semibold text-brand">{t("chat.consent_always")}</button>
          <button type="button" onClick={() => setView({ s: "idle" })} className="min-h-12 rounded-xl px-3 font-semibold text-muted-foreground underline">{t("chat.consent_cancel")}</button>
        </div>
      </section>
    );
  }
  if (view.s === "done") {
    return (
      <div className={box} lang={lang === "fil" ? "fil" : lang}>
        <p className="text-[11px] font-semibold text-muted-foreground">{t("chat.translated_from", { lang: languageName(view.from) })}</p>
        <p className="mt-1 whitespace-pre-wrap break-words">{view.text}</p>
        <div className="mt-1 flex flex-wrap gap-x-3">
          <button type="button" onClick={() => setView({ s: "idle" })} className="min-h-12 text-xs font-semibold text-brand underline">{t("chat.translation_hide")}</button>
          {always && <button type="button" onClick={forget} className="min-h-12 text-xs text-muted-foreground underline">{t("chat.consent_forget")}</button>}
        </div>
      </div>
    );
  }
  return (
    <div className={cn("flex flex-wrap items-center gap-x-2", align === "end" && "justify-end")} aria-live="polite">
      {view.s === "note" && <span className="max-w-xs text-[11px] text-muted-foreground">{t(view.key)}</span>}
      <button type="button" onClick={tap} disabled={view.s === "busy"} aria-label={t("chat.translate_label")}
        className="inline-flex min-h-12 items-center gap-1 rounded-full px-2 text-xs font-semibold text-brand underline disabled:no-underline disabled:opacity-70">
        <span aria-hidden>🌐</span>{view.s === "busy" ? t("chat.translating") : t("chat.translate")}
      </button>
    </div>
  );
}
