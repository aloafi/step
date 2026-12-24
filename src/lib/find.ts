/** What the search looked for, as a pattern that finds the whole words again in the text on screen: «ا» also stands for أ إ آ, «ه» for ة, «ي» for ى, and vowel marks may stand between the letters. */
const same: Record<string, string> = { ا: "[اأإآ]", ه: "[هة]", ي: "[يى]" };
export function pattern(terms: string[]) {
  const word = (x: string) => { const rest = /[\u0621-\u064A]/.test(x) ? "[\u0621-\u0652\u0640]*" : /[a-z]/i.test(x) ? "[a-z]*" : ""; return rest + [...x].map((c) => (same[c] ?? c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")) + "[\u064B-\u0652\u0640]*").join("") + rest; };
  const t = terms.filter((x) => x.length > 1 || /\d/.test(x)); return t.length ? new RegExp(`(${t.map(word).join("|")})`, "gi") : null;
}
/** The part of a long line around the first word found, so it is seen without opening anything. */
export function around(text: string, find: RegExp | null, before = 28) {
  const at = find ? text.search(find) : -1; if (at <= before) return text;
  return `…${text.slice(text.indexOf(" ", at - before) + 1)}`;
}
