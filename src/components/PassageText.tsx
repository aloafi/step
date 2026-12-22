import { passageTitle, type Passage } from "@/lib/types";
import { Rich } from "./bits";

export default function PassageText({ p, tone }: { p: Passage; tone: number }) {
  return (
    <>
      <div className={`ptitle h${tone % 8}`} dir="auto">{passageTitle(p)}</div>
      {p.audio ? <audio controls preload="none" src={p.audio} style={{ width: "100%", marginBottom: 14 }} /> : null}
      {p.text || p.figs.length ? (
        <article className="reading" lang="en">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.figs.map((f) => <figure key={f.src}><img src={f.src} width={f.w} height={f.h} alt={`رسم من المصدر، صفحة ${f.page}`} /></figure>)}
          {p.text?.split("\n").filter(Boolean).map((t, i) => (t.startsWith("## ") ? <h3 key={i}>{t.slice(3)}</h3> : <p key={i}><Rich text={t} /></p>))}
        </article>
      ) : null}
    </>
  );
}
