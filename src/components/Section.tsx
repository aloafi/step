"use client";
import Link from "next/link";
import { useDashboard } from "@/lib/api";
import { bloom } from "@/lib/bloom";
import { SECTIONS, type ModelCard, type SectionId } from "@/lib/types";
import { came, count, Icon, Stairs, Top, tries } from "./bits";
import Flame from "./Flame";
import Wave from "./Wave";

export default function Section({ id, models, top }: { id: SectionId; models: ModelCard[]; /** the passages that came back in the most models */ top?: { t: string; n: number }[] }) {
  const s = SECTIONS.find((x) => x.id === id)!;
  const { data: d } = useDashboard();
  // where the student stands in this list: the model left open, or the first unfinished one after the last that was touched
  const part = (m: ModelCard) => Math.min(1, (d?.models[m.id]?.done ?? 0) / m.q), touched = models.map(part).reduce((k, r, i) => (r > 0 ? i : k), -1);
  const here = d?.last?.section === id ? d.last.model : touched < 0 ? null : (models.slice(touched).find((m) => part(m) < 1) ?? models.find((m) => part(m) < 1))?.id;
  return (
    <div className={`page c-${s.color}`}>
      <Top back="/" />
      <div className="head"><h1 dir="ltr">{s.en}</h1><p>{models.length} نموذج</p><Link className="icon-btn end" href="/search" aria-label="البحث"><Icon name="find" /></Link></div>
      {id === "reading" ? <Link className="comb-card" href="/find" onClick={bloom}><b>أين الجواب؟</b><span className="lens" aria-hidden="true"><i /><i /><i /><u /></span></Link> : null}
      {id === "grammar" ? <Link className="comb-card" href="/skills" onClick={bloom}><b>خريطة مهاراتك</b><span aria-hidden="true">{[[0, 0], [32, 0], [64, 0], [16, 26], [48, 26], [80, 26]].map(([x, y], i) => <i key={i} style={{ "--k": i, "--x": x, "--y": y } as React.CSSProperties} />)}</span></Link> : null}
      {id === "listening" ? <Link className="comb-card" href="/vocab/spell" onClick={bloom}><b>اسمع واكتب</b><span className="waves" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ "--k": i } as React.CSSProperties} />)}</span></Link> : null}
      {top?.length ? <nav className="hot" aria-label="القطع الأكثر تكرارًا">{top.map((x) => <Link key={x.t} href={`/search?q=${encodeURIComponent(x.t)}`} aria-label={`${x.t}، ${came(x.n)}`}><b>{x.t}</b><i dir="ltr">×{x.n}</i></Link>)}</nav> : null}
      <div className="models">
        {models.map((m) => {
          const p = d?.models[m.id], r = part(m);
          return (
            <Link key={m.id} href={`/m/${m.id}`} aria-label={`${m.title}، ${count(m.q)}${m.texts ? "، مع نصوص القطع" : ""}${m.id === here ? "، وصلت هنا" : ""}`} className={`model ${r === 1 ? "done" : ""} ${m.id === here ? "here" : ""}`}>
              {m.id === here ? <i className="stand" aria-hidden="true"><Flame lit /></i> : null}
              <Wave value={r} />
              <span className="t"><b>{String(m.n).padStart(2, "0")}</b><Stairs value={r} /></span>
              <span className="n">{count(m.q)}{m.texts ? <span className="texts"><Icon name="text" size={14} />مع النصوص</span> : null}</span>
              {p && r > 0 ? <span className="n">{Math.round(r * 100)}%{p.attempts ? <bdi> · {tries(p.attempts)}</bdi> : null}</span> : null}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
