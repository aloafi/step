"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { SECTIONS, type Catalog, type Dashboard } from "@/lib/types";
import { getPref, setPref, usePref } from "@/lib/api";
import { count } from "./bits";
import Flame from "./Flame";
import Goal from "./Goal";

const DAYS = [["ح", "الأحد"], ["ن", "الإثنين"], ["ث", "الثلاثاء"], ["ر", "الأربعاء"], ["خ", "الخميس"], ["ج", "الجمعة"], ["س", "السبت"]];
const run = (n: number) => (n <= 1 ? "يوم" : n === 2 ? "يومان متتاليان" : n <= 10 ? "أيام متتالية" : n < 100 ? "يومًا متتاليًا" : "يوم متتالٍ");
const GOALS = [10, 25, 50, 100, 250, 500, 1000, 2000, 3000];
const R = 43, W = 14, ROUND = 2 * Math.PI * R, CUT = W + 5; // round ends stick out by half the width each, plus a small gap

/** green for right, red for wrong; both keep at least a dot, whatever the share */
function Arcs({ right, any, dark = false }: { right: number; any: boolean; dark?: boolean }) {
  const ink = (c: string) => `var(--${c}${dark ? "-d" : ""})`, part = Math.min(ROUND - CUT - 0.1, Math.max(CUT + 0.1, ROUND * right));
  if (!any) return dark ? null : <circle cx="52" cy="52" r={R} stroke="var(--line)" />;
  if (right === 0 || right === 1) return <circle cx="52" cy="52" r={R} stroke={ink(right ? "green" : "red")} />;
  const arc = (c: string, from: number, len: number) => <circle cx="52" cy="52" r={R} stroke={ink(c)} strokeDasharray={`${len - CUT} ${ROUND}`} strokeDashoffset={-(from + CUT / 2)} />;
  return <>{arc("red", part, ROUND - part)}{arc("green", 0, part)}</>;
}

/** a number that runs to its value when it changes */
function useRun(to: number) {
  const [n, set] = useState(to), from = useRef(0);
  useEffect(() => {
    const a = from.current; from.current = to; if (a === to || matchMedia("(prefers-reduced-motion: reduce)").matches) return set(to);
    const t0 = performance.now(); let id = requestAnimationFrame(function f(t) { const k = Math.min(1, (t - t0) / 800); set(Math.round(a + (to - a) * (1 - (1 - k) ** 3))); if (k < 1) id = requestAnimationFrame(f); }); return () => cancelAnimationFrame(id);
  }, [to]);
  return n;
}

/** The student's own week, accuracy and distance covered, in one panel. */
export default function Progress({ d, catalog }: { d: Dashboard | null | undefined; catalog: Catalog }) {
  const week = d?.week ?? [0, 0, 0, 0, 0, 0, 0], most = Math.max(...week, 1);
  const today = new Date(Date.now() + 3 * 3600e3).getUTCDay(); // the streak follows Riyadh days
  const lit = !!d?.today, streak = d?.streak ?? 0, ice = d?.ice ?? [], frozen = !lit && ice.includes(1), solved = d?.solved ?? 0, right = solved ? (d?.correct ?? 0) / solved : 0;
  // rounded, but never 100% while there is a mistake
  const percent = right < 1 ? Math.min(99, Math.round(right * 100)) : 100;
  const total = catalog.models.reduce((a, m) => a + m.q, 0);
  const parts = SECTIONS.map((s) => ({ ...s, done: catalog.models.filter((m) => m.section === s.id).reduce((a, m) => a + (d?.models[m.id]?.done ?? 0), 0) })).filter((s) => s.done);
  const done = parts.reduce((a, s) => a + s.done, 0);
  const shownPercent = useRun(solved ? percent : 0), shownDone = useRun(done);
  // the student's own goal until it is reached, then a near step again
  const [own, setOwn] = useState(0);
  const kept = usePref("goal");
  useEffect(() => setOwn(Number(getPref("goal")) || 0), [kept]);
  const goal = own > done && own <= total ? own : GOALS.find((g) => g > done && g < total) ?? total;
  const aim = (n: number) => { setOwn(n); setPref("goal", String(n)); };
  return (
    <section className={`me ${d ? "" : "wait"}`} aria-label="تقدمك" aria-busy={!d}>
      <div>
        <div className="streak">
          <div className="top-line">
            <Flame lit={lit} n={streak} ice={frozen} />
            {streak ? <span className="sr">{streak}</span> : null}
          </div>
          {streak ? <strong>{run(streak)}</strong> : null}
          <p>{lit ? "سلسلتك محفوظة اليوم" : frozen ? "تجمّدت سلسلتك، حل سؤالًا وتذوب" : streak ? "حل سؤالًا اليوم حتى لا تنقطع" : "حل سؤالًا وابدأ سلسلتك"}</p>
        </div>
        <ol className="week" aria-label="إجاباتك في آخر سبعة أيام">
          {week.map((n, i) => { const day = DAYS[(today + i + 1) % 7], now = i === 6, iced = !n && ice.includes(6 - i); return (
            <li key={i} className={`${n ? "on" : ""} ${now ? "now" : ""} ${iced ? "iced" : ""}`} style={{ "--i": i } as React.CSSProperties} aria-label={`${now ? "اليوم" : day[1]}: ${iced ? "محمي" : n}`}>
              <span className="slot">{iced ? <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v18M4.2 7.5l15.6 9M19.8 7.5l-15.6 9M9.5 4.5L12 7l2.5-2.5M9.5 19.5L12 17l2.5 2.5" /></svg> : n || null}<i style={n ? { height: `${16 + (n / most) * 62}%` } : undefined} /></span>{now ? "اليوم" : day[0]}
            </li>
          ); })}
        </ol>
      </div>
      <div>
        <div className="ring">
          <svg viewBox="0 0 104 107" fill="none" strokeWidth={W} strokeLinecap="round" aria-hidden="true">
            <g transform="translate(0 3) rotate(-90 52 52)"><Arcs right={right} any={!!solved} dark /></g>
            <g transform="rotate(-90 52 52)"><Arcs right={right} any={!!solved} /></g>
          </svg>
          <div>{solved ? <b dir="ltr" className={percent === 100 ? "full" : undefined}>{shownPercent}%</b> : null}الدقة</div>
        </div>
        <div className="climbed">
          <div className="ends"><b>{done ? count(shownDone || 1) : "ابدأ الآن"}</b>{done < total ? <Goal value={goal} min={done + 1} max={total} onChange={aim} /> : <span>أنهيت كل الأسئلة</span>}</div>
          <div className="meter" aria-hidden="true">{parts.map((s) => <i key={s.id} className={`c-${s.color}`} style={{ width: `${(s.done / goal) * 100}%` }} />)}</div>
          <div className="ends"><p><b>{d?.completed ?? 0}</b> من {catalog.models.length} نموذج</p><Link className="medal-link" href="/medals" aria-label="الأوسمة"><svg viewBox="0 0 24 26" aria-hidden="true"><path d="M6 1h5l1 3 1-3h5l-4 9h-4z" /><circle cx="12" cy="17" r="8" /><path className="star" d="M12 12.4l1.4 2.9 3.2.4-2.4 2.2.6 3.2-2.8-1.6-2.8 1.6.6-3.2-2.4-2.2 3.2-.4z" /></svg></Link></div>
        </div>
      </div>
    </section>
  );
}
