"use client";
import Link from "next/link";
import { useDashboard } from "@/lib/api";
import { SECTIONS, SET, type Catalog } from "@/lib/types";
import { Icon, Stairs, Top } from "./bits";

export default function Home({ catalog }: { catalog: Catalog }) {
  const { data: d } = useDashboard();
  const accuracy = d && d.solved ? Math.round((d.correct / d.solved) * 100) : 0;
  return (
    <div className="page">
      <Top />
      <h1 className="sr">STEP MASTER</h1>
      <div className="stats" aria-live="polite">
        <div className="stat c-orange"><Icon name="flame" size={30} /><div><b>{d?.streak ?? 0}</b><span>أيام متتالية</span></div></div>
        <div className="stat c-green"><Icon name="check" size={30} /><div><b>{d?.solved ?? 0}</b><span>سؤال محلول</span></div></div>
        <div className="stat c-blue"><Icon name="target" size={30} /><div><b>{accuracy}%</b><span>الدقة</span></div></div>
        <div className="stat c-violet"><Icon name="flag" size={30} /><div><b>{d?.completed ?? 0}</b><span>نماذج مكتملة</span></div></div>
      </div>
      {d?.last ? (
        <div className="resume">
          <div className="grow"><strong dir="ltr" style={{ textAlign: "right" }}>{d.last.title}</strong><span className="sub">{d.last.answered} من {d.last.total}</span></div>
          <Link className="btn c-green" href={`/m/${d.last.model}/play?mode=${d.last.mode}${d.last.passage ? `&p=${d.last.passage}` : ""}`}>أكمل</Link>
        </div>
      ) : null}
      <nav className="sections" aria-label="الأقسام">
        {SECTIONS.map((s) => {
          const ms = catalog.models.filter((m) => m.section === s.id);
          const n = s.id === "vocabulary" ? Math.ceil(catalog.vocab / SET) : ms.length;
          const total = ms.reduce((a, m) => a + m.q, 0), done = ms.reduce((a, m) => a + (d?.models[m.id]?.done ?? 0), 0);
          return (
            <Link key={s.id} href={`/s/${s.id}`} className={`section-card c-${s.color}`}>
              <b dir="ltr">{s.en}</b><span>{s.id === "vocabulary" ? `${catalog.vocab} كلمة` : `${n} نموذج`}</span>
              <Stairs value={s.id === "vocabulary" ? 0 : total ? done / total : 0} />
            </Link>
          );
        })}
      </nav>
      {d?.mistakes ? <Link className="linkbar" href="/mistakes"><span>مراجعة الأخطاء</span><span>{d.mistakes}</span></Link> : null}
      <footer className="foot"><a href="https://t.me/stepacademy" rel="noreferrer" target="_blank">المصدر: أكاديمية ستيب المجانية</a></footer>
    </div>
  );
}
