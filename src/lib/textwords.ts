import { look } from "./gloss.ts";
import { slips } from "./misprint.ts";
import { passageLines } from "./spoken.ts";
import type { Model } from "./types";

/** A word of the reading passages: its meaning (AI), in how many passages it comes, and a sentence that uses it. */
export type TextWord = { w: string; ar: string; n: number; ex: string | null };
const EASY = new Set(["cannot", "past", "far", "mile", "led", "due", "upon", "either", "mark"]);
const TIDY = /^["\u201c]?[A-Z].*[.!?]["\u201d]?$/;
/** The words met in the most passages, each text counted once however many models print it. Words everybody knows are not in the dictionary (gloss.ts), so they never come up. */
export function textWords(models: (Model | null)[], max = 240): { words: TextWord[]; texts: number } {
  const seen = new Set<string>(), found = new Map<string, { ar: string; n: number; ex: string[] }>();
  for (const m of models) for (const p of m?.section === "reading" ? m.passages : []) {
    const key = (p.text ?? "").toLowerCase().replace(/[^a-z]/g, "").slice(0, 80); if ((p.text?.length ?? 0) < 200 || seen.has(key)) continue; seen.add(key);
    const here = new Set<string>();
    for (const line of passageLines(p.text)) for (const s of line.bits) for (const t of s.split(/[^A-Za-z'\u2019-]+/)) {
      const g = look(t); if (!g || EASY.has(g.base)) continue;
      const f = found.get(g.base) ?? { ar: g.ar, n: 0, ex: [] }; found.set(g.base, f); if (!here.has(g.base)) { here.add(g.base); f.n++; }
      const x = s.trim(); if (x.length >= 40 && x.length <= 130 && !line.head && TIDY.test(x) && !slips(x).length) f.ex.push(x);
    }
  }
  const used = new Set<string>();
  const words = [...found].sort((a, b) => b[1].n - a[1].n || a[0].localeCompare(b[0])).slice(0, max).map(([w, f]) => {
    // the shortest sentence no other word took
    const ex = f.ex.sort((a, b) => a.length - b.length).find((x) => !used.has(x)) ?? f.ex[0] ?? null; if (ex) used.add(ex); return { w, ar: f.ar, n: f.n, ex };
  });
  return { words, texts: seen.size };
}
