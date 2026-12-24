"use client";
import Link from "next/link";
import { useDashboard } from "@/lib/api";
import { SECTIONS, type SectionId } from "@/lib/types";
import { came, count, Icon, Stairs, Top } from "./bits";

type Card = { id: string; section: SectionId; title: string; total: number; mcq: number; audio: boolean; passages: { id: string; name: string; ar: string | null; often?: number; n: number; i: number; /** can be read here, unlike others of this model */ text?: boolean }[] };
export default function Overview({ model }: { model: Card }) {
  const { data: d } = useDashboard();
  const color = SECTIONS.find((s) => s.id === model.section)!.color;
  const mcq = model.mcq;
  const p = d?.models[model.id];
  const open = d?.last?.model === model.id && !d.last.passage;
  const noAudio = model.section === "listening" && !model.audio;
  return (
    <div className={`page c-${color}`}>
      <Top back={`/s/${model.section}`} />
      <div className="head"><Stairs className="mark" value={p ? p.done / model.total : 0} /><div><h1 dir="ltr">{model.title}</h1><p>{count(model.total)}</p></div></div>
      <div className="row">
        <Link className={`btn c-${color}`} href={`/m/${model.id}/play?mode=learning`}>{open && d?.last?.mode === "learning" ? "أكمل التعلّم" : "تعلّم"}</Link>
        {mcq >= 5 ? <Link className="btn ghost" href={`/m/${model.id}/play?mode=exam`}>{open && d?.last?.mode === "exam" ? "أكمل الاختبار" : "اختبار"}{mcq !== model.total ? ` (${count(mcq)})` : ""}</Link> : null}
      </div>
      {noAudio ? <p className="note"><Icon name="sound" size={18} /><span>التسجيل الأصلي غير موجود في المصدر، والصوت يقرأ السؤال والخيارات. <Link className="to-ear" href="/ear">درّب أذنك</Link></span></p> : null}
      {model.passages.length ? (
        <div className="bars">
          {model.passages.map(({ i, n, ...x }) => {
            const done = d?.passages[x.id] ?? 0;
            return (
              <Link key={x.id} href={`/m/${model.id}/${x.id}`} className={`bar h${i % 8}`}>
                {done ? <i className="so-far" aria-hidden="true" style={{ "--v": Math.min(1, done / n), "--i": i } as React.CSSProperties} /> : null}
                <span className="num">{i + 1}</span>
                <span className="name" dir="auto">{x.name}{x.ar ? <small dir="rtl" style={{ textAlign: "left" }}>{x.ar}</small> : null}</span>
                {x.text ? <span className="has-text" role="img" aria-label="مع نص القطعة" title="مع نص القطعة"><Icon name="text" size={18} /></span> : null}
                {x.often ? <span className="chip often" dir="ltr" title={came(x.often)} aria-label={came(x.often)}>×{x.often}</span> : null}
                {done >= n ? <span className="all" role="img" aria-label="حُلّت كلها"><Icon name="check" size={18} /></span> : <span className="cnt" dir="rtl">{done ? `${done} من ${n}` : count(n)}</span>}
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
