// Message columns the shop chat reads. A plain module on purpose (owner, 23 Dec 2026: "Message the seller" showed
// "This page couldn't load"): the chat page is a server component, and a value imported from a "use client" file
// (components/chat/chat-thread.tsx) is not the text on the server but a reference to the browser code, so the page's
// database read broke. Shared values live here; tests/server-client-imports.test.ts keeps it that way.
export const CHAT_COLS = "id, sender_id, body, created_at, read_at, is_system, system_kind, system_link, client_id";
/** With replies, edits and files once the Phase 3 database update (20261224000001) is on. */
export const CHAT_COLS_V3 = `${CHAT_COLS}, image_path, reply_to, edited_at, removed_at, attachment_kind, attachment_name, attachment_seconds`;
