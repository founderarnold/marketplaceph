"use client";

import { createContext, useContext, useMemo } from "react";
import { makeT, type Locale, type TFunction } from "./shared";

const Ctx = createContext<{ locale: Locale; t: TFunction }>({ locale: "en", t: makeT("en") });

export function LocaleProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  const value = useMemo(() => ({ locale, t: makeT(locale) }), [locale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useT() {
  return useContext(Ctx);
}

/**
 * Chat screens (Phase 6): chat.* words in the member's chat language; everything else as the site language.
 * `words` is one language's chat words, sent by the server (lib/i18n/chat.ts), so phones don't download all three.
 */
export function ChatWordsProvider({ words, children }: { words: Record<string, string>; children: React.ReactNode }) {
  const outer = useContext(Ctx);
  const value = useMemo(() => {
    const site = makeT(outer.locale);
    const t: TFunction = (key, vars) => {
      let s = key.startsWith("chat.") ? words[key] : undefined;
      if (s === undefined) return site(key, vars);
      if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
      return s;
    };
    return { locale: outer.locale, t };
  }, [words, outer.locale]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}
