/** The streak's little fire: alight and flickering once today counts, grey and nearly still until then. Moved by CSS transforms only, so it costs phones nothing. */
const Shape = () => (
  <>
    <path className="lick a" d="M13 48C6 40 8 31 13 24c2 7 11 9 11 19z" />
    <path className="lick b" d="M51 49c8-8 7-19 2-25-2 7-12 10-12 19z" />
    <path className="core" d="M33 4c1 12 22 22 22 43 0 13-10 22-23 22S9 60 9 47c0-11 8-17 11-25 2 5 4 7 7 8 0-10 1-19 6-26z" />
  </>
);
export default function Flame({ lit }: { lit: boolean }) {
  return (
    <svg className={`flame ${lit ? "lit" : ""}`} viewBox="0 0 64 74" aria-hidden="true">
      <g className="sparks"><circle cx="16" cy="20" r="2.6" /><circle cx="47" cy="16" r="2.2" /><circle cx="25" cy="10" r="1.8" /></g>
      <g className="edge"><Shape /></g>
      <g className="fire"><Shape /></g>
      <path className="heart" d="M33 31c1 8 14 13 14 24 0 8-6 12-15 12s-15-4-15-12c0-7 6-9 8-15 2 3 4 4 6 4 0-5 0-9 2-13z" />
      <path className="spot" d="M33 47c1 5 7 7 7 12 0 4-3 6.5-8 6.5s-8-2.5-8-6.5c0-4 3-5 4-8 1 1.5 2 2 3 2 0-2 1-4 2-6z" />
    </svg>
  );
}
