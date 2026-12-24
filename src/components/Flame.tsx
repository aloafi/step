/** The streak's little fire: alight and flickering once today counts, grey and nearly still until then. Every part that moves is its own layer, moved by the graphics chip alone, so a phone's processor can sleep while it burns. */
const CORE = "M33 4c1 12 22 22 22 43 0 13-10 22-23 22S9 60 9 47c0-11 8-17 11-25 2 5 4 7 7 8 0-10 1-19 6-26z";
const LEFT = "M13 48C6 40 8 31 13 24c2 7 11 9 11 19z", RIGHT = "M51 49c8-8 7-19 2-25-2 7-12 10-12 19z";
export const PARTS: [string, string][] = [
  ["edge lick a", LEFT], ["edge lick b", RIGHT], ["edge core", CORE], ["fire lick a", LEFT], ["fire lick b", RIGHT], ["fire core", CORE],
  ["heart", "M33 31c1 8 14 13 14 24 0 8-6 12-15 12s-15-4-15-12c0-7 6-9 8-15 2 3 4 4 6 4 0-5 0-9 2-13z"], ["spot", "M33 47c1 5 7 7 7 12 0 4-3 6.5-8 6.5s-8-2.5-8-6.5c0-4 3-5 4-8 1 1.5 2 2 3 2 0-2 1-4 2-6z"],
];
/** With `n`, the number stands in the heart of the fire. */
export default function Flame({ lit, n, ice = false }: { lit: boolean; n?: number; /** a missed day that the shield saved */ ice?: boolean }) {
  return (
    <span className={`flame ${lit ? "lit" : ""} ${n ? "with" : ""} ${ice ? "ice" : ""}`} aria-hidden="true">
      {lit ? <><span className="ember" /><span className="ember" /><span className="ember" /></> : null}
      {PARTS.map(([c, d]) => (n && c === "spot" ? null : <svg key={c} className={c} viewBox="0 0 64 74"><path d={d} /></svg>))}
      {n ? <svg className="count" viewBox="0 0 64 74"><text x="32" y={[0, 62, 60.5, 58, 56.5][Math.min(4, String(n).length)]} textAnchor="middle" fontSize={[0, 36, 29, 23, 18][Math.min(4, String(n).length)]}>{n}</text></svg> : null}
    </span>
  );
}
