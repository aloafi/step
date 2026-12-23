/** How far into a timed paper a steady reader is after a share of the time. Reading costs time by the word (120 a minute) and every question some thought, so a long passage earns its minutes and short grammar questions pass quickly. */
type Item = { id: string; text: string; opts: { t: string }[]; p?: string | null };
const words = (s?: string | null) => (s ? s.split(/\s+/).filter(Boolean).length : 0);
export function costs(qs: Item[], passages: { id: string; text?: string | null }[]): number[] {
  const read = new Set<string>();
  return qs.map((q) => { const own = q.p && !read.has(q.p) ? passages.find((x) => x.id === q.p) : undefined; if (q.p) read.add(q.p); return 25 + (words(q.text) + words(q.opts.map((o) => o.t).join(" ")) + words(own?.text)) / 2; });
}
/** questions that should be behind a steady reader, with a fraction */
export function pace(cost: number[], share: number): number {
  let left = Math.min(1, Math.max(0, share)) * cost.reduce((a, b) => a + b, 0);
  for (let i = 0; i < cost.length; i++) { if (left < cost[i]) return i + left / cost[i]; left -= cost[i]; }
  return cost.length;
}
