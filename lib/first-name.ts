/** Titles people type before their name; the header greets them by the name after it. */
const TITLES = /^(mr|mrs|ms|miss|mx|dr|dra|engr|atty|arch|ar|prof|sir|maam|ma'am|madam|hon|rev|fr|sr|sra|pastor|coach|kuya|ate)\.?$/i;

/**
 * The first name to greet a member with, from their account's display name (owner, 29 Dec 2026: show who is signed in).
 * null when there is no usable name (empty, an email address or a phone number); the header then says "My account".
 */
export function firstNameOf(displayName: string | null | undefined): string | null {
  const full = (displayName ?? "").replace(/\s+/g, " ").trim();
  if (!full || full.includes("@") || !/\p{L}/u.test(full)) return null;
  // "Dela Cruz, Juan" is written family name first.
  const comma = full.match(/^[^,]+,\s*(.+)$/);
  const words = (comma && !/^(jr|sr|ii|iii|iv|inc|co|corp|llc|cpa|md|rn|lpt|phd|mba)\b/i.test(comma[1]) ? comma[1] : full).split(" ");
  while (words.length > 1 && TITLES.test(words[0])) words.shift();
  const word = words[0].replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}.'’-]+$/gu, "");
  if (!/\p{L}/u.test(word)) return null;
  // ALL CAPS or all small letters read better as a name; "McArthur" or "JR" stay as typed.
  const name = word.length > 3 && (word === word.toUpperCase() || word === word.toLowerCase())
    ? word.toLowerCase().replace(/(^|[-'’])\p{L}/gu, (c) => c.toUpperCase())
    : word.charAt(0).toUpperCase() + word.slice(1);
  return name.slice(0, 24);
}
