"use client";
import Link from "next/link";
import { useState } from "react";
import { settled, student, useLoad, type Attempt } from "@/lib/api";
import type { Passage, Question } from "@/lib/types";
import Flame from "./Flame";
import { count, Failed, Icon, Loading, Top } from "./bits";
import Player from "./Player";

type Paper = Attempt & { size: number; questions: Question[]; passages: Passage[] };
const SIZES = [{ n: 70, min: 105, time: "ساعة و45 دقيقة", tone: "blue" }, { n: 21, min: 30, time: "30 دقيقة", tone: "green" }];

/** The hand sweeps round as the page opens; the two colours are the two parts of the exam. */
function Watch() {
  const R = 44, C = 2 * Math.PI * R, part = (4 / 7) * C;
  return (
    <svg className="watch" viewBox="0 0 120 132" aria-hidden="true">
      <g className="knob"><rect x="53" y="2" width="14" height="14" rx="4" /><rect x="93" y="17" width="12" height="9" rx="3" transform="rotate(42 99 21)" /></g>
      <circle className="case" cx="60" cy="72" r="56" /><circle className="dial" cx="60" cy="72" r="36" />
      <g fill="none" strokeWidth="11" strokeLinecap="round" transform="rotate(-90 60 72)">
        <circle className="arc a" cx="60" cy="72" r={R} strokeDasharray={`${part - 15} ${C}`} strokeDashoffset="-7" style={{ "--len": part } as React.CSSProperties} />
        <circle className="arc b" cx="60" cy="72" r={R} strokeDasharray={`${C - part - 15} ${C}`} strokeDashoffset={-part - 7} style={{ "--len": C - part } as React.CSSProperties} />
      </g>
      <path className="hand" d="M60 72V46" /><circle className="pin" cx="60" cy="72" r="5" />
    </svg>
  );
}

type Past = { id: string; size: number; ago: number; r: number; g: number };
const when = (n: number) => (n === 0 ? "اليوم" : n === 1 ? "أمس" : `قبل ${n === 2 ? "يومين" : n <= 10 ? `${n} أيام` : `${n} يومًا`}`);
/** Past exams as columns, oldest first: blue for reading, green for grammar. The flame stands on the best one, and each opens its result. */
function Climb({ past }: { past: Past[] }) {
  const pct = past.map((x) => Math.round(((x.r + x.g) / x.size) * 100)), best = pct.lastIndexOf(Math.max(...pct));
  return (
    <nav className="past" aria-label="اختباراتك السابقة" dir="ltr">{past.map((x, k) => (
      <Link key={x.id} href={`/result/${x.id}`} style={{ "--k": k } as React.CSSProperties} aria-label={`${pct[k]}%، ${when(x.ago)}`}>
        <b>{k === best ? <Flame lit /> : null}{pct[k]}%</b>
        <i aria-hidden="true"><u className="c-green" style={{ height: `${(x.g / x.size) * 100}%` }} /><u className="c-blue" style={{ height: `${(x.r / x.size) * 100}%` }} /></i>
        <small dir="rtl">{when(x.ago)}</small>
      </Link>))}</nav>
  );
}

export default function Mock() {
  const { data, failed, retry } = useLoad(() => settled().then(async () => { const [open, past] = await Promise.all([student<Paper | null>("get_mock"), student<Past[]>("get_mocks").catch(() => [])]); return { open, past }; }));
  const [set, setSet] = useState<Paper | null>(null), [busy, setBusy] = useState(0), [err, setErr] = useState(false), [ask, setAsk] = useState(0);
  const start = async (n: number) => {
    if (busy) return; setAsk(0); setBusy(n); setErr(false);
    try { setSet(await student<Paper>("get_mock", { p_size: n })); scrollTo({ top: 0 }); } catch { setErr(true); }
    setBusy(0);
  };
  if (failed) return <Failed retry={retry} />;
  if (!data) return <Loading />;
  if (set) return <Player modelId={null} mode="exam" passages={set.passages} questions={set.questions} exit="/" tone="blue" given={set} limit={(SIZES.find((s) => s.n === set.size)?.min ?? 105) * 60} />;
  const open = data.open, left = open ? open.size - Object.keys(open.answers).length : 0;
  return (
    <div className="page">
      <Top back="/" />
      <div className="mock">
        <Watch />
        <h1>اختبار محاكي</h1>
        <p><i className="dot c-blue" />قراءة<i className="dot c-green" />قواعد</p>
        {open ? <button className="btn c-orange wide" onClick={() => setSet(open)}>أكمل اختبارك، باقي {count(left)}</button> : null}
        {err ? <div className="warn" role="alert">تعذّر الاتصال، أعد المحاولة</div> : null}
        <div className="sizes">{SIZES.map((s) => <button key={s.n} className={`size-card c-${s.tone}`} aria-busy={busy === s.n} disabled={!!busy} onClick={() => (left < (open?.size ?? 0) ? setAsk(s.n) : void start(s.n))}><b>{s.n}</b><span>سؤالًا</span><small><Icon name="clock" size={18} />{s.time}</small></button>)}</div>
        {data.past.length ? <Climb past={data.past} /> : null}
        <Link className="note" href="/s/listening">الاستماع له قسمه، لأن المصدر بلا تسجيلات صوتية</Link>
      </div>
      {ask && open ? <div className="modal" onClick={(e) => { if (e.target === e.currentTarget) setAsk(0); }} onKeyDown={(e) => { if (e.key === "Escape") setAsk(0); }}>
        <div role="dialog" aria-modal="true" aria-label="اختبار لم يكتمل"><h2>عندك اختبار لم يكتمل</h2><p>إذا بدأت اختبارًا جديدًا لن تستطيع إكماله.</p>
          <div className="row"><button className="btn ghost" style={{ flex: 1 }} onClick={() => void start(ask)}>ابدأ جديدًا</button><button autoFocus className="btn c-orange" style={{ flex: 1 }} onClick={() => setSet(open)}>أكمل اختبارك</button></div></div>
      </div> : null}
    </div>
  );
}
