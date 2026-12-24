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
