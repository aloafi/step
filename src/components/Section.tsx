"use client";
import Link from "next/link";
import { useDashboard } from "@/lib/api";
import { bloom } from "@/lib/bloom";
import { SECTIONS, type ModelCard, type SectionId } from "@/lib/types";
import { count, Icon, Stairs, Top } from "./bits";
import Wave from "./Wave";

export default function Section({ id, models }: { id: SectionId; models: ModelCard[] }) {
  const s = SECTIONS.find((x) => x.id === id)!;
  const { data: d } = useDashboard();
  return (
    <div className={`page c-${s.color}`}>
      <Top back="/" />
      <div className="head"><h1 dir="ltr">{s.en}</h1><p>{models.length} نموذج</p><Link className="icon-btn end" href="/search" aria-label="البحث"><Icon name="find" /></Link></div>
      {id === "grammar" ? <Link className="comb-card" href="/skills" onClick={bloom}><b>خريطة مهاراتك</b><span aria-hidden="true">{[[0, 0], [32, 0], [64, 0], [16, 26], [48, 26], [80, 26]].map(([x, y], i) => <i key={i} style={{ "--k": i, "--x": x, "--y": y } as React.CSSProperties} />)}</span></Link> : null}
      {id === "listening" ? <Link className="comb-card" href="/vocab/spell" onClick={bloom}><b>اسمع واكتب</b><span className="waves" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ "--k": i } as React.CSSProperties} />)}</span></Link> : null}
      <div className="models">
        {models.map((m) => {
          const p = d?.models[m.id], r = p ? Math.min(1, p.done / m.q) : 0;
          return (
            <Link key={m.id} href={`/m/${m.id}`} aria-label={`${m.title}، ${count(m.q)}`} className={`model ${r === 1 ? "done" : ""}`}>
              <Wave value={r} />
              <span className="t"><b>{String(m.n).padStart(2, "0")}</b><Stairs value={r} /></span>
              <span className="n">{count(m.q)}</span>
              {p && r > 0 ? <span className="n">{Math.round(r * 100)}%{p.attempts ? ` (${p.attempts === 1 ? "محاولة" : `${p.attempts} محاولات`})` : ""}</span> : null}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
