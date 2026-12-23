import { cookies } from "next/headers";
import { DEFAULT_LOCALE, isLocale, LOCALE_COOKIE, makeT, type Locale } from "./shared";
import { makeChatT } from "./chat";
import { chatLangFromCookies, type ChatLang } from "@/lib/chat-translate";

/** Reads the visitor's language (cookie). Request-time: call inside a Suspense boundary. */
export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get(LOCALE_COOKIE)?.value;
  return isLocale(value) ? value : DEFAULT_LOCALE;
}

export async function getT() {
  const locale = await getLocale();
  return { locale, t: makeT(locale) };
}

/** Chat screens (Phase 6): the chat language (English, Taglish or Bisaya) and a t() that uses it for chat.* words. */
export async function getChatT(): Promise<{ locale: Locale; chatLang: ChatLang; t: ReturnType<typeof makeT> }> {
  const jar = await cookies();
  const locale = await getLocale();
  const chatLang = chatLangFromCookies((n) => jar.get(n)?.value);
  return { locale, chatLang, t: makeChatT(chatLang, makeT(locale)) };
}
