"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { lastLoose, results, student, useLoad } from "@/lib/api";
import { differ } from "@/lib/differ";
import { heardPart } from "@/lib/ear";
import { makeDuel, nick } from "@/lib/duel";
import { SKILLS } from "@/lib/skills";
import { markToday, trail } from "@/lib/trail";
import { SECTIONS, type Result } from "@/lib/types";
import { clock, Failed, Fixed, Gist, Icon, Loading, Rich, Top, Why } from "./bits";
import Flame from "./Flame";
import Peak from "./Peak";
import { RuleButton } from "./RuleCard";
import Share from "./Share";

const score = (r: Result) => { const graded = r.mode === "exam" ? r.total : r.correct + r.wrong; return graded ? Math.round((r.correct / graded) * 100) : 0; };

export default function Results({ id, order = [] }: { id: string; order?: string[] }) {
  const { data: r, failed, retry } = useLoad(async () => results.get(id) ?? (await student<Result>("get_result", { p_attempt: id })), [id], results.get(id) ?? null);
  const [only, setOnly] = useState<"wrong" | "all">("wrong"), [asking, setAsking] = useState(false), router = useRouter();
  useEffect(() => { if (r && !r.wrong && !r.blank) setOnly("all"); }, [r]);
  useEffect(() => { if (r && trail(r.passage)?.ear) markToday("heard"); }, [r]);
  const goal = r ? score(r) : 0;
  if (failed) return <Failed retry={retry} />;
  if (!r) return <Loading />;
  const pct = goal, blank = r.blank > r.total / 2;
  // after a whole model, the one that follows it in the same section
  const after = r.model && !r.passage ? order.filter((x) => x[0] === r.model![0]).sort() : [], next = r.model ? after[after.indexOf(r.model) + 1] : undefined;
  const part = heardPart(r.mock ? r.items : []); // read aloud in the mock exam
  const { ear, next: then } = trail(r.passage) ?? {}; // after one passage, the one that follows it
  // the skill that cost the most points here
  const lost = new Map<string, number>(); for (const q of r.items) if (q.s && SKILLS[q.s] && q.c === false) lost.set(q.s, (lost.get(q.s) ?? 0) + 1);
  const focus = [...lost].sort((a, b) => b[1] - a[1])[0], deaf = r.items.filter((q) => q.p && part.has(q.p) && q.c === false).length;
  const items = only === "all" ? r.items : r.items.filter((x) => x.ok && x.c !== true);
  const again = r.model ? `/m/${r.model}/play?mode=${r.mode}${r.passage ? `&p=${r.passage}` : ""}&fresh=1` : r.day ? "/daily" : r.duel ? `/duel?c=${r.duel}` : r.mock ? "/mock" : lastLoose();
  // the same questions can be sent to a friend, with this result as the one to beat
  const fit = !r.day && !r.duel && r.items.filter((q) => q.type === "mcq" && q.ok && !q.p && q.c !== null && q.c !== undefined).length >= 5;
  const dare = () => { setAsking(true); void makeDuel(id, nick()).then((c) => router.push(`/duel?c=${c}`)).catch(() => setAsking(false)); };
  return (
    <div className="page">
      <Top back={ear ? "/ear" : r.model ? `/m/${r.model}` : r.day ? "/daily" : r.duel ? `/duel?c=${r.duel}` : "/"}>{r.correct ? <Share title={r.model ? `${SECTIONS.find((s) => s.id[0] === r.model![0])?.en ?? ""} ${r.model.slice(1)}` : r.mock ? "STEP Mock" : r.day ? "Daily 10" : "STEP"} pct={pct} line={`${r.correct} / ${r.mode === "exam" ? r.total : r.correct + r.wrong}`} /> : null}</Top>
      <Peak key={id} score={pct} party={r.correct >= r.wrong + r.blank} say={blank ? "بقيت أسئلة بلا إجابة" : pct === 100 ? "وصلت القمة" : pct >= 90 ? "ممتاز" : pct >= 75 ? "جيد جدًا" : pct >= 50 ? "جيد، راجع أخطاءك وترتفع" : "راجع الأخطاء وأعد المحاولة"} />
      <div className="tiles">
        <div className="c-green"><b>{r.correct}</b><span>صحيحة</span></div><div className="c-red"><b>{r.wrong}</b><span>خاطئة</span></div>
        {r.blank > 0 ? <div><b>{r.blank}</b><span>بلا إجابة</span></div> : null}<div><b dir="ltr">{clock(r.time)}</b><span>الوقت</span></div>
      </div>
      {r.mock ? <div className="by">{SECTIONS.map((s, k) => { const own = r.items.filter((q) => (q.p && part.has(q.p) ? "l" : q.id[0]) === s.id[0]), ok = own.filter((q) => q.c).length; return own.length ? <div key={s.id} className={`c-${s.color}`}><b dir="ltr">{s.en}</b><span className="track"><i style={{ width: `${(ok / own.length) * 100}%`, "--i": k } as React.CSSProperties} /></span><span dir="ltr">{ok} / {own.length}</span></div> : null; })}</div> : null}
      <div className="row" style={{ justifyContent: "center" }}>{next ? <Link className="btn" href={`/m/${next}`}>النموذج التالي ({Number(next.slice(1))})</Link> : then && !ear ? <Link className="btn" href={`/m/${r.model}/play?mode=${r.mode}&p=${then}`}>القطعة التالية</Link> : <Link className="btn" href={ear ? "/ear" : r.model ? `/m/${r.model}` : r.day ? "/daily" : r.duel ? `/duel?c=${r.duel}` : "/"}>{ear ? "قطعة أخرى" : "تم"}</Link>}{r.day || r.duel ? null : <Link className="btn ghost" href={ear ? `/m/${r.model}/${r.passage}` : again}>{ear ? "اقرأ نصها" : r.model ? "أعد المحاولة" : r.mock ? "اختبار جديد" : lastLoose() === "/quick" ? "عشرة أخرى" : lastLoose() === "/repeated" ? "المجموعة التالية" : "أعد المحاولة"}</Link>}{r.wrong && r.model ? <Link className="btn ghost" href="/mistakes">تدرّب على أخطائك</Link> : null}</div>
      {fit ? <button type="button" className="dare" disabled={asking} aria-busy={asking} onClick={dare}><span aria-hidden="true"><Flame lit /><i className="blue"><Flame lit /></i></span><b>تحدَّ صاحبك بنفس الأسئلة</b></button> : null}
      {deaf >= 3 && deaf >= (focus?.[1] ?? 0) ? <Link className="focus" href="/ear"><Icon name="sound" size={26} /><span>أكثر أخطائك هنا في<b>الاستماع</b></span><em>تدرّب</em></Link> : focus && focus[1] >= 2 ? <Link className="focus" href={`/train?s=${focus[0]}`}><Icon name="target" size={26} /><span>أكثر أخطائك هنا في<b dir="auto">{SKILLS[focus[0]].name}</b></span><em>تدرّب</em></Link> : null}
      <div className="seg"><button aria-pressed={only === "wrong"} onClick={() => setOnly("wrong")}>مراجعة الأخطاء</button><button aria-pressed={only === "all"} onClick={() => setOnly("all")}>كل الأسئلة</button></div>
      {items.map((q) => {
        const mine = q.opts.find((o) => o.l === q.o), right = q.a ? q.opts.find((o) => o.l === q.a)?.t : q.at, apart = mine && right && q.c === false && q.a ? differ(mine.t, right) : null;
        return (
          <article className="item" key={q.id}>
            <p className="q" dir="auto"><Rich text={q.text} signs={q.signs} />{q.tr?.length ? <Gist text={q.tr.join("\n")} own={!q.trai} /> : null}</p>
            {mine && q.c === false ? <p className="line r"><Icon name="cross" size={18} /><span dir="auto"><Rich text={mine.t} signs={apart?.[0]} /></span></p> : null}
            {right ? <p className="line g"><Icon name="check" size={18} /><span dir="auto"><Rich text={right} signs={apart?.[1]} /></span></p> : <p dir="rtl">لا توجد إجابة مؤكدة في المصدر</p>}
            <Fixed was={right} now={q.fix} quiet={!!q.ai && (only === "wrong" || q.c === false)} />
            {only === "wrong" || q.c === false ? <Why text={q.ai} /> : null}
            {mine && q.c === false ? <RuleButton skill={q.s} text={q.text} right={right} fixed={q.fix} why={q.ai} wrong={mine.t} sure train /> : null}
            {q.clue ? <blockquote className="from" lang="en" dir="ltr"><Rich text={q.clue} /><Gist text={q.gist} /></blockquote> : null}
            {q.src ? <p className="src-note" dir="rtl">{q.src}</p> : null}
          </article>
        );
      })}
      {!items.length ? <div className="empty"><strong>لا أخطاء</strong></div> : null}
    </div>
  );
}
