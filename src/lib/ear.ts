import type { Model, Passage } from "./types";

/** A reading passage that can be listened to instead: `s` seconds long, `n` questions. */
export type Heard = { id: string; m: string; name: string; ar: string | null; s: number; n: number };
const PER_MINUTE = 150; // words the voice says in a minute

/** The recordings of the listening section are not in the source, but the voice of the site reads. Passages the length of a real recording, with choices to pick from, shortest first; one that the source prints twice is here once. */
export function heard(models: (Model | null)[]): Heard[] {
  const best = new Map<string, Heard & { ok: number }>();
  for (const m of models) for (const p of m?.section === "reading" ? m.passages : []) {
    const words = p.text?.match(/[A-Za-z\d][^\s]*/g)?.length ?? 0, qs = m!.questions.filter((q) => q.p === p.id), ok = qs.filter((q) => q.ok && q.type === "mcq").length;
    if (p.figs.length || words < 60 || words > 330 || ok < 2 || ok * 2 < qs.length) continue;
    const key = p.text!.toLowerCase().replace(/[^a-z]/g, "").slice(0, 80), was = best.get(key); if (was && was.ok >= ok) continue;
    best.set(key, { id: p.id, m: m!.id, name: name(p), ar: p.en && p.ar ? p.ar : null, s: Math.round(((words / PER_MINUTE) * 60) / 5) * 5, n: qs.length, ok });
  }
  return [...best.values()].sort((a, b) => a.s - b.s || a.id.localeCompare(b.id)).map(({ ok: _, ...x }) => x);
}
const name = (p: Passage) => p.en || p.ar || p.label || `Passage ${p.n}`;
/** three lengths, a third of the list each */
export const lengths = <T,>(list: T[]) => { const k = Math.ceil(list.length / 3); return [list.slice(0, k), list.slice(k, 2 * k), list.slice(2 * k)]; };
export const long = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
/** the listening part of a mock exam: the passages that come after the grammar */
export function heardPart(qs: { id: string; p: string | null }[]): Set<string> { const g = qs.map((q) => q.id[0]).lastIndexOf("g"); return new Set(g < 0 ? [] : qs.slice(g + 1).flatMap((q) => (q.p ? [q.p] : []))); }
/** "The word “species” in paragraph (3)": a question about a word needs the sentence it stands in, which nobody can point at in a recording. Returns that sentence and the word in it. */
export function lineOf(question: string, lines: { n: number | null; bits: string[] }[], paras: number[]): { text: string; at: number; len: number } | null {
  if (!/\b(?:words?|pronouns?|phrases?|expressions?|refers?|meaning)\b/i.test(question)) return null;
  const word = (/["\u201c\u201d\u2018]\s*([A-Za-z][A-Za-z' -]{0,40}?)\s*(?:in paragraph)?["\u201c\u201d\u2019]/.exec(question) ?? /\b(?:word|pronoun|phrase|expression)\s+\(?([A-Za-z-]{2,24})\)?\s+(?:in|at|is|refers?|means?)\b/i.exec(question))?.[1]; if (!word || /^(?:in|is|that|which)$/i.test(word)) return null;
  const find = new RegExp(`(?<![A-Za-z])${word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/[ -]/g, "[ -]").replace(/s$/, "s?")}(?![A-Za-z])`, "i");
  // a small word like "it" stands in many places: only when it comes once is it certain which one is meant
  const small = /^(?:it|its|they|them|their|theirs|this|that|these|those|he|she|his|her|him|we|us|our|one|ones|which|who|so|then|also|while|as)$/i.test(word);
  for (const pool of [lines.filter((l) => l.n !== null && paras.includes(l.n)), lines]) {
    const hits = pool.flatMap((l) => l.bits.map((b) => b.replace(/\[\/?u\]/g, "").trim())).flatMap((text) => [...text.matchAll(new RegExp(find.source, "gi"))].map((m) => ({ text, at: m.index, len: m[0].length })));
    if (hits.length) return (small && hits.length > 1) || hits[0].text.length > 300 ? null : hits[0];
  }
  return null;
}
