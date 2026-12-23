import Flame from "./Flame";
/** The progress bar. From the third right answer in a row it catches fire, and the fire grows; a mistake puts it out. */
export default function Track({ done, of, run = 0, out = 0, children }: { done: number; of: number; run?: number; out?: number; children?: React.ReactNode }) {
  const hot = run >= 3;
  return (
    <div className={`track ${hot ? "hot" : ""}`} role="progressbar" aria-valuemin={0} aria-valuemax={of} aria-valuenow={done} aria-label="التقدم">
      <i style={{ width: `${(done / of) * 100}%` }}>{hot ? <u /> : null}{hot ? <span key={run} className="tip" style={{ "--f": Math.min(1.5, 0.82 + run * 0.06) } as React.CSSProperties}><Flame lit /></span> : out ? <span key={`o${out}`} className="tip puff"><Flame lit={false} /></span> : null}</i>{children}
    </div>
  );
}
