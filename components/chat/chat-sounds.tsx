"use client";
import { useEffect, useState } from "react";
import { CHAT_SOUND_EVENT, chatSoundOn, playChatSound, primeChatSounds, setChatSound } from "@/lib/chat-sound";
import { useT } from "@/lib/i18n/client";
import { createClient } from "@/lib/supabase/client";

/** The chat open right now. ChatThread sets it, so a message there isn't announced twice. */
export const OPEN_CHAT = { id: null as string | null };

/**
 * Plays the "Flame spark" when someone sends the member a message (shop or job chat) while they are anywhere on
 * MarketplacePH. Realtime follows row level security, so only the member's own chats ever arrive.
 */
export function ChatAlerts({ me }: { me: string }) {
  useEffect(() => {
    primeChatSounds();
    const supabase = createClient();
    type Msg = { sender_id: string; conversation_id?: string; thread_id?: string; is_system?: boolean };
    const onMsg = (p: { new: unknown }) => {
      const m = p.new as Msg;
      const chat = m?.conversation_id ?? m?.thread_id ?? null;
      if (!m || m.sender_id === me || m.is_system || (chat && OPEN_CHAT.id === chat)) return;
      playChatSound("message");
    };
    const channel = supabase.channel(`chat-alerts:${me}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, onMsg)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "job_messages" }, onMsg)
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, [me]);
  return null;
}

/** "Sounds on / off" switch for the chat screens. Kept on this device. */
export function ChatSoundToggle({ className = "" }: { className?: string }) {
  const { t } = useT();
  const [on, setOn] = useState(true);
  useEffect(() => {
    const read = () => setOn(chatSoundOn());
    read();
    window.addEventListener(CHAT_SOUND_EVENT, read);
    return () => window.removeEventListener(CHAT_SOUND_EVENT, read);
  }, []);
  return (
    <button type="button" aria-pressed={on} title={t(on ? "chat.sound_turn_off" : "chat.sound_turn_on")}
      onClick={() => { const next = !on; setChatSound(next); if (next) playChatSound("message"); }}
      className={`inline-flex min-h-11 items-center gap-1 rounded-full px-3 text-xs font-semibold text-muted-foreground hover:text-foreground ${className}`}>
      <span aria-hidden>{on ? "🔔" : "🔕"}</span>{t(on ? "chat.sound_on" : "chat.sound_off")}
    </button>
  );
}
