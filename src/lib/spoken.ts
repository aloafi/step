import { repaired, slips } from "./misprint.ts"; // with its ending, so the tests can run this file as it is
import type { Question } from "./types";

/** The text a voice should say for a line of the site: no markup, a word the source prints wrongly is said right, and a gap in a sentence is said as "blank". */
export function spoken(t: string): string {
  return repaired(t.replace(/\[\/?u\]/g, "")).replace(/\s*=\s*(?:\u2026|\.{2,}|-{3,}|_{2,})+\s*$/u, " means?").replace(/\s=\s/g, " means ")
    .replace(/[\s.\u2026_\-\u2013\u2014]*(?:\u2026|\.{3,}|_{3,}|-{4,})[\s.\u2026_\-\u2013\u2014]*(?=\s*[?\u061f:.,"\u201d)]*\s*$)/u, " ")
    .replace(/\s*(?:\u2026|\.{3,}|_{3,}|-{4,})[.\u2026_\-\s]*/gu, " blank ").replace(/\s\/\s/g, ", ").replace(/\?{2,}/g, "?").replace(/[()[\]\u201c\u201d"]/g, " ").replace(/[ \t]+/g, " ").replace(/\s+([?\u061f:.,])/g, "$1").trim();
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
    if (last !== undefined && (last.length < 25 || (/(?:^|[\s(])[A-Z]\.$/.test(last) && /^[A-Z]\./.test(x)) || /^[a-z\d,;)]/.test(x) || (last.split("[u]").length !== last.split("[/u]").length))) out[out.length - 1] = last + x; else out.push(x);
  }
  return out;
}
export type Line = { head: boolean; /** the number the source gives this paragraph */ n: number | null; bits: string[] };
const MARK = /(?<![\d,(\-\u2013])\(?(?<!\d)(\d{1,2})\s?(?:\)|[.\-](?!\d))[.\-]?\s*(?=["\u201c'(]?[\p{L}\d])/gu;
/** A passage as lines of sentences; the page and the voice must cut it the same way.
    The source often runs its numbered paragraphs together ("... inventory.4) Inventory control"). Its own numbers, when they follow one another, start a new line. */
export function passageLines(text: string | null): Line[] {
  const out: Line[] = []; let last = 0, fresh = true;
  const add = (n: number | null, t: string) => { if (t.trim()) out.push({ head: false, n, bits: sentences(t.trim()) }); };
  for (const line of text?.split("\n").filter(Boolean) ?? []) {
    if (line.startsWith("## ")) { fresh = true; out.push({ head: true, n: null, bits: sentences(line.slice(3)) }); continue; }
    let from = 0, n: number | null = null;
    for (const m of line.matchAll(MARK)) {
      const before = line.slice(from, m.index).trimEnd(), k = Number(m[1]);
      if (k !== last + 1 && !(fresh && k === 1) && !(last === 0 && k === 2 && (before || out.length))) continue;
      if (before && !/(?:[.!?:]["\u201d\u2019)\]]*|\[\/u\])$/.test(before) && !/[a-z]$/.test(line.slice(from, m.index))) continue;
      if (before.endsWith(":") && /^\p{Ll}/u.test(line.slice(m.index + m[0].length))) continue; // a list inside a sentence
      add(n, line.slice(from, m.index)); from = m.index + m[0].length; n = last = k; fresh = false;
    }
    add(n, line.slice(from));
  }
  return out;
}
/** the sentences of a passage as pieces for the voice, wherever its listen button stands */
export const passagePieces = (id: string, lines: Line[]) => lines.flatMap((l, i) => l.bits.map((text, k) => ({ key: `p:${id}.${i}.${k}`, text, clip: `${id}.${i}-${k}` })));
/** the words a voice says, in order; the server times them and the page marks them, so both must count the same way */
export const sayWords = (t: string) => t.split(/\s+/).filter((w) => /[\p{L}\d]/u.test(w));

const GAP = "\u2026|\\.{3,}|_{3,}|-{4,}";
const TOKEN = new RegExp(`(?:${GAP})[.\u2026_\\-]*|(?:(?!${GAP})\\S)+`, "gu");
const bare = (w: string) => w.toLowerCase().replace(/[^\p{L}\d]/gu, "");
/** For every spoken word, where it stands in the text on the page ([start, end]). A gap is said "blank", "=" is said "means"; anything unmatched stays on the word before it. */
export function places(shown: string): [number, number][] {
  const odd = slips(shown), here = [...shown.matchAll(TOKEN)].map((m) => ({ s: m.index, e: m.index + m[0].length, w: bare(odd.find((o) => o.start >= m.index && o.start < m.index + m[0].length)?.right ?? m[0]) || (m[0] === "=" ? "means" : new RegExp(GAP, "u").test(m[0]) ? "blank" : "") })).filter((x) => x.w);
  const said = sayWords(spoken(shown)).map(bare), n = said.length, k = here.length;
  const best = Array.from({ length: n + 1 }, () => new Uint16Array(k + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = k - 1; j >= 0; j--) best[i][j] = said[i] === here[j].w ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const at: number[] = []; let j = 0;
  for (let i = 0; i < n; i++) {
    let to = -1;
    while (j < k && best[i][j] > best[i + 1][j]) { if (said[i] === here[j].w && best[i][j] === best[i + 1][j + 1] + 1) { to = j++; break; } j++; }
    at.push(to >= 0 ? to : at.length ? at[at.length - 1] : 0);
  }
  return k ? at.map((x) => [here[x].s, here[x].e]) : [];
}
