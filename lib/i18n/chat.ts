import words from "@/messages/chat-words.json";
import { isChatLang, type ChatLang } from "@/lib/chat-translate";
import type { TFunction } from "./shared";

// Chat screens (FLAME PH Chat, Phase 6): English, Filipino (Taglish) or Bisaya, chosen on the chat screen and kept in
// the "chat_lang" cookie. messages/chat-words.json holds this site's own chat.* words (English exactly as in en.json,
// Taglish-friendly Filipino, and Bisaya) and is copied as-is to FLAME PH, Manager's Pizza and NegosyoDepot.
// Only chat.* keys come from it; every other word on the page still follows the site language.

type Words = Record<string, string>;
const W = words as unknown as { en: Words; fil: Words; ceb: Words };

export function chatWords(lang: ChatLang): Words {
  return W[lang];
}

/** A t() for chat screens: chat.* words in the chat language (falling back to English), anything else from `site`. */
export function makeChatT(lang: ChatLang, site: TFunction): TFunction {
  return (key, vars) => {
    if (!key.startsWith("chat.")) return site(key, vars);
    let s = W[lang][key] ?? W.en[key];
    if (s === undefined) return site(key, vars);
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
}

export { isChatLang, type ChatLang };
