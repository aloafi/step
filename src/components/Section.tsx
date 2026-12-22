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
      {id === "grammar" ? <Link className="comb-card" href="/skills" onClick={bloom}><b>خريطة مهاراتك</b><svg viewBox="0 0 118 62" aria-hidden="true">{[[18, 18], [50, 18], [82, 18], [34, 45], [66, 45], [98, 45]].map(([x, y], i) => <path key={i} style={{ "--k": i } as React.CSSProperties} d={`M${x} ${y - 16}l14 8v16l-14 8-14-8v-16z`} />)}</svg></Link> : null}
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
