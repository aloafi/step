"use client";
import { useEffect, useRef, useState } from "react";
import type { Climb } from "@/lib/climb";
import { firstName, getMe } from "@/lib/me";
import { sound } from "@/lib/sound";
import type { Run } from "@/lib/types";
import Flame from "./Flame";
import { confetti, Icon, Stairs } from "./bits";

export const right = (r: Run) => [...r.marks].filter((x) => x === "1").length;
/** more right answers wins; the same number, the faster one */
export const ahead = (a: Run, b: Run) => right(a) - right(b) || b.time - a.time;

/** Two fires on one stair: question by question, whoever was right goes up. */
export default function Race({ me, foe }: { me: Run; foe: Run }) {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), tags = useRef<(HTMLSpanElement | null)[]>([]);
  const [score, setScore] = useState([0, 0]), [end, setEnd] = useState(false), [turn, setTurn] = useState(0), [on, setOn] = useState(false), [flat, setFlat] = useState(false), [spots, setSpots] = useState<({ x: number; y: number; tall: number } | null)[]>([null, null]);
  const lead = ahead(me, foe), final = [right(me), right(foe)];
  useEffect(() => {
    let gone = false, s: Climb | null = null, eye: IntersectionObserver | undefined; const still = matchMedia("(prefers-reduced-motion: reduce)").matches; setScore([0, 0]); setEnd(false); setFlat(false); setSpots([null, null]);
    const over = () => { if (gone) return; setScore(final); setEnd(true); if (lead > 0) { sound.done(); confetti(); } else if (lead < 0) sound.bad(); };
    void import("@/lib/climb").then(async ({ climb }) => {
      if (gone || !cv.current) return;
      s = climb(cv.current, { still, onSpot: (x, y, tall, k) => setSpots((o) => { const n = [...o]; n[lead >= 0 ? k : 1 - k] = { x, y, tall }; return n; }), onTips: (t) => t.forEach((p, k) => { const el = tags.current[lead >= 0 ? k : 1 - k], b = box.current; if (el && b) el.style.transform = `translate(${p.x * b.clientWidth}px, ${p.y * b.clientHeight}px) translate(-50%, -100%)`; }) });
      if (!s) { setFlat(true); return over(); }
      // the first fire on the stair is the winner's, so that it can run on to the top; the student's own stays orange either way
      const c = s, won = lead >= 0; c.fire(0.3); c.view("race", 0, 0.04); c.race(won ? "second" : "first"); requestAnimationFrame(() => setOn(true)); eye = new IntersectionObserver(([e]) => c.sleep(!e.isIntersecting)); eye.observe(box.current!);
      await new Promise((ok) => setTimeout(ok, 1500)); let a = 0, b = 0, run = 0;
      for (let i = 0; i < me.marks.length && !gone; i++) { const m = me.marks[i] === "1", f = foe.marks[i] === "1"; if (m) { a++; sound.good(Math.min(++run, 6)); } else run = 0; if (f) b++; setScore([a, b]); await c.round(won ? m : f, won ? f : m); }
      if (gone) return; if (lead) await c.summit(won ? (getMe() ? firstName(getMe()!.name) : "أنت") : foe.name);
      over();
    }).catch(() => { if (!gone) { setFlat(true); over(); } });
    return () => { gone = true; eye?.disconnect(); s?.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [turn, me.marks, foe.marks, foe.name]);
  return (
    <div ref={box} className={`peak rally ${on ? "on" : ""} ${end ? "end" : ""}`}>
      <canvas key={`${turn}${foe.name}${foe.marks}`} ref={cv} aria-hidden="true" />
      {spots.map((p, i) => p && <div key={i} className={`spot-fire ${i ? "blue" : ""}`} aria-hidden="true" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, "--w": `${Math.round(p.tall * 0.86)}px` } as React.CSSProperties}><Flame lit /></div>)}
      {flat ? <div className="flat-race" aria-hidden="true"><img className="night" src="/figures/gate-night.webp" alt="" />{final.map((n, i) => <span key={i} className={i ? "blue" : ""}><Stairs value={n / me.marks.length} /></span>)}</div>
        : <>{["أنت", foe.name].map((t, i) => <span key={i} ref={(el) => { tags.current[i] = el; }} className={`tag-of ${i ? "blue" : ""}`} aria-hidden="true">{t}</span>)}</>}
      <b className="versus" dir="ltr" aria-label={`أنت ${final[0]}، ${foe.name} ${final[1]}`}><span key={`a${score[0]}`}>{score[0]}</span><i>:</i><span key={`b${score[1]}`} className="blue">{score[1]}</span></b>
      <p role="status">{!end ? "" : lead > 0 ? (final[0] === final[1] ? "فزت بفارق السرعة" : "فزت") : lead < 0 ? (final[0] === final[1] ? `${foe.name} أسرع منك` : `الفوز هالمرة لـ${foe.name}`) : "تعادل"}</p>
      {end && !flat ? <button type="button" className="replay" onClick={() => { setOn(false); setTurn(turn + 1); }} aria-label="أعد السباق"><Icon name="again" size={22} /></button> : null}
    </div>
  );
}
