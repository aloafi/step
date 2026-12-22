import type { Question } from "./types";

/** The text a voice should say for a line of the site: no markup, and a gap in a sentence is said as "blank". */
export function spoken(t: string): string {
  return t.replace(/\[\/?u\]/g, "").replace(/\s*=\s*(?:\u2026|\.{2,}|-{3,}|_{2,})+\s*$/u, " means?").replace(/\s=\s/g, " means ")
    .replace(/[\s.\u2026_\-\u2013\u2014]*(?:\u2026|\.{3,}|_{3,}|-{4,})[\s.\u2026_\-\u2013\u2014]*(?=\s*[?\u061f:.,"\u201d)]*\s*$)/u, " ")
    .replace(/\s*(?:\u2026|\.{3,}|_{3,}|-{4,})[.\u2026_\-\s]*/gu, " blank ").replace(/\s\/\s/g, ", ").replace(/\?{2,}/g, "?").replace(/[()\u201c\u201d"]/g, " ").replace(/[ \t]+/g, " ").replace(/\s+([?\u061f:.,])/g, "$1").trim();
}
/** part "q" is the question, "A".."E" an option */
export const partText = (q: Question, part: string) => (part === "q" ? q.text : q.opts.find((o) => o.l === part)?.t) ?? "";
/** changes the clip address when the text changes, so no browser keeps an old recording */
export function stamp(t: string) { let h = 5381; for (let i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0; return h.toString(36); }
/** sentences of a paragraph, so the one being read can be marked; short bits ("U.S.") and [u]..[/u] pairs stay whole */
export function sentences(t: string): string[] {
  const out: string[] = [];
  for (const x of t.match(/[^.!?]*[.!?]+["\u201d\u2019)\]]*\s*|[^.!?]+$/g) ?? [t]) {
    const last = out[out.length - 1];
    if (last !== undefined && (last.length < 25 || /^[a-z\d,;)]/.test(x) || (last.split("[u]").length !== last.split("[/u]").length))) out[out.length - 1] = last + x; else out.push(x);
  }
  return out;
}
/** a passage as lines of sentences; the page and the voice must cut it the same way */
export const passageLines = (text: string | null) => (text?.split("\n").filter(Boolean) ?? []).map((t) => ({ head: t.startsWith("## "), bits: sentences(t.replace(/^## /, "")) }));
