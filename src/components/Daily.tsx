"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { settled, student, useLoad, type Attempt } from "@/lib/api";
import { sound } from "@/lib/sound";
import type { Question, Result } from "@/lib/types";
import { clock, confetti, Failed, Icon, Loading, Top } from "./bits";
import Player from "./Player";

type Day = Attempt & { day: string; done: boolean; correct: number | null; questions: Question[]; others?: number; below?: number };
const load = () => settled().then(() => student<Day>("get_daily"));

/** Ten questions, the same for everybody today, once. */
export default function Daily() {
  const { data, failed, retry } = useLoad(load);
  const [end, setEnd] = useState(false);
  if (failed) return <Failed retry={retry} />;
  if (!data) return <Loading />;
  if (data.done) return <Board d={data} fresh={end} />;
  if (end) return <Loading />;
  return <Player modelId={null} mode="learning" passages={[]} questions={data.questions} exit="/" tone="violet" given={data} onDone={(_: Result) => { setEnd(true); retry(); }} />;
}

const quiet = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
/** hours and minutes until midnight in Riyadh */
const left = () => { const m = 1440 - Math.floor(((Date.now() / 60000) + 180) % 1440); return `${Math.floor(m / 60)}:${String(m % 60).padStart(2, "0")}`; };

function Board({ d, fresh }: { d: Day; fresh: boolean }) {
  const marks = d.questions.map((q) => d.answers[q.id]?.c === true), ok = marks.filter(Boolean).length;
  const [open, setOpen] = useState(0), [told, setTold] = useState(false), [wait, setWait] = useState("");
  // the tiles turn over one by one, each right one a step higher
  useEffect(() => {
    if (!fresh || quiet()) return setOpen(marks.length);
    let k = 0, up = 0; const t = setInterval(() => { if (marks[k]) sound.good(++up); else sound.bad(); setOpen(++k); if (k >= marks.length) { clearInterval(t); if (ok >= 7) confetti(); } }, 260);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { const f = () => setWait(left()); f(); const t = setInterval(f, 20000); return () => clearInterval(t); }, []);
  const all = open >= marks.length, others = d.others ?? 0, better = others >= 5 ? Math.round(((d.below ?? 0) / others) * 100) : null;
  const share = async () => {
    const [, m, day] = d.day.split("-").map(Number), row = marks.map((x) => (x ? "🟩" : "🟥")), text = `تحدي STEP اليوم ${day}/${m}\n${row.slice(0, 5).join("")}\n${row.slice(5).join("")}\n${ok} من ${marks.length} في ${clock(d.time)}\n${location.origin}/daily`;
    try { if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setTold(true); setTimeout(() => setTold(false), 2200); } } catch {}
  };
  return (
    <div className="page c-violet">
      <Top back="/" />
      <div className="day">
        <h1>تحدي اليوم</h1>
        <ol className="tiles-10" aria-label={`${ok} صحيحة من ${marks.length}`}>{marks.map((x, i) => <li key={i} className={i < open ? (x ? "yes" : "no") : ""}><span /><span><Icon name={x ? "check" : "cross"} size={26} /></span></li>)}</ol>
        <div className={`day-score ${all ? "in" : ""}`}><b dir="ltr">{ok}<small>/{marks.length}</small></b><span className="timer"><Icon name="clock" size={20} /><b dir="ltr">{clock(d.time)}</b></span></div>
        {better !== null ? <p className={`beat ${all ? "in" : ""}`}>أفضل من <b>{better}%</b> من طلاب اليوم</p> : null}
        <div className="row"><button className="btn c-violet" onClick={() => void share()}><Icon name={told ? "check" : "send"} size={22} />{told ? "نُسخت" : "شارك نتيجتك"}</button><Link className="btn ghost" href={`/result/${d.id}`}>راجع الأسئلة</Link></div>
        {wait ? <p className="note"><Icon name="clock" size={18} />التحدي التالي بعد <b dir="ltr">{wait}</b></p> : null}
      </div>
    </div>
  );
}
