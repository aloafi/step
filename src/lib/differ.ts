/** Where two options part ways, word by word: [marks in a, marks in b], each as start, end, start, end. Null when they are too different for the comparison to teach anything. */
export function differ(a: string, b: string): [number[], number[]] | null {
  const cut = (t: string) => [...t.matchAll(/\S+/g)].map((m) => ({ w: m[0], s: m.index, e: m.index + m[0].length }));
  const x = cut(a), y = cut(b), n = x.length, k = y.length;
  if (n < 4 || k < 4 || n > 80 || k > 80 || /\[\/?u\]|\(\d+\)/.test(a + b)) return null;
  const best = Array.from({ length: n + 1 }, () => new Uint8Array(k + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = k - 1; j >= 0; j--) best[i][j] = x[i].w === y[j].w ? best[i + 1][j + 1] + 1 : Math.max(best[i + 1][j], best[i][j + 1]);
  const same = best[0][0]; if (same === Math.max(n, k) || same < Math.min(n, k) * 0.5) return null;
  const p: number[] = [], q: number[] = []; let i = 0, j = 0;
  // neighbours join into one mark
  const add = (to: number[], t: string, w: { s: number; e: number }) => { if (to.length && !t.slice(to[to.length - 1], w.s).trim()) to[to.length - 1] = w.e; else to.push(w.s, w.e); };
  while (i < n || j < k) {
    if (i < n && j < k && x[i].w === y[j].w) { i++; j++; } else if (j >= k || (i < n && best[i + 1][j] >= best[i][j + 1])) add(p, a, x[i++]); else add(q, b, y[j++]);
  }
  return [p, q];
}
