"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { lastLoose, results, student, useLoad } from "@/lib/api";
import { sound } from "@/lib/sound";
import { SKILLS } from "@/lib/skills";
import { SECTIONS, type Result } from "@/lib/types";
import { clock, confetti, Failed, Icon, Loading, Rich, Stairs, Top } from "./bits";

const score = (r: Result) => { const graded = r.mode === "exam" ? r.total : r.correct + r.wrong; return graded ? Math.round((r.correct / graded) * 100) : 0; };

export default function Results({ id, order = [] }: { id: string; order?: string[] }) {
  const { data: r, failed, retry } = useLoad(async () => results.get(id) ?? (await student<Result>("get_result", { p_attempt: id })), [id], results.get(id) ?? null);
  const [up, setUp] = useState(0);
  const [only, setOnly] = useState<"wrong" | "all">("wrong");
  useEffect(() => { if (r && r.correct >= r.wrong + r.blank) setTimeout(confetti, 850); if (r && !r.wrong && !r.blank) setOnly("all"); }, [r]);
  // the score climbs to its value once
  const goal = r ? score(r) : 0;
  useEffect(() => {
    if (!goal || matchMedia("(prefers-reduced-motion: reduce)").matches) return setUp(goal);
    let lit = 0; const t0 = performance.now(); let id = requestAnimationFrame(function step(t) { const k = Math.min(1, (t - t0) / 1100), v = Math.round(goal * (1 - (1 - k) ** 2)), s = v ? Math.max(1, Math.round(v / 20)) : 0; if (s > lit) { lit = s; sound.step(s); } setUp(v); if (k < 1) id = requestAnimationFrame(step); });
    return () => cancelAnimationFrame(id);
  }, [goal]);
  if (failed) return <Failed retry={retry} />;
  if (!r) return <Loading />;
  const pct = goal, blank = r.blank > r.total / 2;
  // after a whole model, the one that follows it in the same section
  const after = r.model && !r.passage ? order.filter((x) => x[0] === r.model![0]).sort() : [], next = r.model ? after[after.indexOf(r.model) + 1] : undefined;
  // the skill that cost the most points here
  const lost = new Map<string, number>(); for (const q of r.items) if (q.s && SKILLS[q.s] && q.c === false) lost.set(q.s, (lost.get(q.s) ?? 0) + 1);
  const focus = [...lost].sort((a, b) => b[1] - a[1])[0];
  const items = only === "all" ? r.items : r.items.filter((x) => x.ok && x.c !== true);
  const again = r.model ? `/m/${r.model}/play?mode=${r.mode}${r.passage ? `&p=${r.passage}` : ""}&fresh=1` : r.day ? "/daily" : r.mock ? "/mock" : lastLoose();
  return (
    <div className="page">
      <Top back={r.model ? `/m/${r.model}` : r.day ? "/daily" : "/"} />
      <div className="score climb"><Stairs value={up / 100} /><b aria-label={`${pct}%`}>{up}%</b><p>{blank ? "بقيت أسئلة بلا إجابة" : pct >= 90 ? "ممتاز" : pct >= 75 ? "جيد جدًا" : pct >= 50 ? "جيد، راجع أخطاءك وترتفع" : "راجع الأخطاء وأعد المحاولة"}</p></div>
      <div className="tiles">
        <div className="c-green"><b>{r.correct}</b><span>صحيحة</span></div><div className="c-red"><b>{r.wrong}</b><span>خاطئة</span></div>
        {r.blank > 0 ? <div><b>{r.blank}</b><span>بلا إجابة</span></div> : null}<div><b dir="ltr">{clock(r.time)}</b><span>الوقت</span></div>
      </div>
      {r.mock ? <div className="by">{SECTIONS.map((s, k) => { const own = r.items.filter((q) => q.id[0] === s.id[0]), ok = own.filter((q) => q.c).length; return own.length ? <div key={s.id} className={`c-${s.color}`}><b dir="ltr">{s.en}</b><span className="track"><i style={{ width: `${(ok / own.length) * 100}%`, "--i": k } as React.CSSProperties} /></span><span dir="ltr">{ok} / {own.length}</span></div> : null; })}</div> : null}
      <div className="row" style={{ justifyContent: "center" }}>{next ? <Link className="btn" href={`/m/${next}`}>النموذج التالي ({Number(next.slice(1))})</Link> : <Link className="btn" href={r.model ? `/m/${r.model}` : r.day ? "/daily" : "/"}>تم</Link>}{r.day ? null : <Link className="btn ghost" href={again}>{r.model ? "أعد المحاولة" : r.mock ? "اختبار جديد" : lastLoose() === "/quick" ? "عشرة أخرى" : lastLoose() === "/repeated" ? "المجموعة التالية" : "أعد المحاولة"}</Link>}{r.wrong && r.model ? <Link className="btn ghost" href="/mistakes">تدرّب على أخطائك</Link> : null}</div>
      {focus && focus[1] >= 2 ? <Link className="focus" href={`/train?s=${focus[0]}`}><Icon name="target" size={26} /><span>أكثر أخطائك هنا في<b dir="auto">{SKILLS[focus[0]].name}</b></span><em>تدرّب</em></Link> : null}
      <div className="seg"><button aria-pressed={only === "wrong"} onClick={() => setOnly("wrong")}>مراجعة الأخطاء</button><button aria-pressed={only === "all"} onClick={() => setOnly("all")}>كل الأسئلة</button></div>
      {items.map((q) => {
        const mine = q.opts.find((o) => o.l === q.o), right = q.a ? q.opts.find((o) => o.l === q.a)?.t : q.at;
        return (
          <article className="item" key={q.id}>
            <p className="q" dir="auto"><Rich text={q.text} /></p>
            {mine && q.c === false ? <p className="line r"><Icon name="cross" size={18} /><span dir="auto">{mine.t}</span></p> : null}
            {right ? <p className="line g"><Icon name="check" size={18} /><span dir="auto">{right}</span></p> : <p dir="rtl">لا توجد إجابة مؤكدة في المصدر</p>}
            {q.src ? <p className="src-note" dir="rtl">{q.src}</p> : null}
          </article>
        );
      })}
      {!items.length ? <div className="empty"><strong>لا أخطاء</strong></div> : null}
    </div>
  );
}
