"use client";
import Link from "next/link";
import { useDashboard } from "@/lib/api";
import { passageTitle, SECTIONS, type Model } from "@/lib/types";
import { count, Icon, Stairs, Top } from "./bits";

export default function Overview({ model }: { model: Model }) {
  const { data: d } = useDashboard();
  const color = SECTIONS.find((s) => s.id === model.section)!.color;
  const mcq = model.questions.filter((q) => q.type === "mcq" && q.ok).length;
  const p = d?.models[model.id];
  const open = d?.last?.model === model.id && !d.last.passage;
  const noAudio = model.section === "listening" && !model.passages.some((x) => x.audio);
  return (
    <div className={`page c-${color}`}>
      <Top back={`/s/${model.section}`} />
      <div className="head"><Stairs className="mark" value={p ? p.done / model.questions.length : 0} /><div><h1 dir="ltr">{model.title}</h1><p>{count(model.questions.length)}</p></div></div>
      <div className="row">
        <Link className={`btn c-${color}`} href={`/m/${model.id}/play?mode=learning`}>{open && d?.last?.mode === "learning" ? "أكمل التعلّم" : "تعلّم"}</Link>
        {mcq >= 5 ? <Link className="btn ghost" href={`/m/${model.id}/play?mode=exam`}>{open && d?.last?.mode === "exam" ? "أكمل الاختبار" : "اختبار"}{mcq !== model.questions.length ? ` (${count(mcq)})` : ""}</Link> : null}
      </div>
      {noAudio ? <p className="note"><Icon name="sound" size={18} />الصوت يقرأ السؤال والخيارات. التسجيل الأصلي غير موجود في المصدر</p> : null}
      {model.passages.length ? (
        <div className="bars">
          {model.passages.map((x, i) => {
            const n = model.questions.filter((q) => q.p === x.id).length;
            const done = d?.passages[x.id] ?? 0;
            if (!n && !x.text && !x.figs.length) return null;
            return (
              <Link key={x.id} href={`/m/${model.id}/${x.id}`} className={`bar h${i % 8}`}>
                <span className="num">{i + 1}</span>
                <span className="name" dir="auto">{passageTitle(x)}{x.en && x.ar ? <small dir="rtl" style={{ textAlign: "left" }}>{x.ar}</small> : null}</span>
                <span className="cnt" dir="rtl">{done ? `${Math.min(done, n)} من ${n}` : count(n)}</span>
              </Link>
            );
          })}
        </div>
      ) : null}
    </div>
  );
}
