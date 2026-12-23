"use client";
import { useEffect, useRef, useState } from "react";
import type { Climb } from "@/lib/climb";
import { getMe, firstName } from "@/lib/me";
import { sound } from "@/lib/sound";
import Flame from "./Flame";
import { confetti, Stairs } from "./bits";

/** A score as a climb: the fire goes up the stair as far as the score allows, and the sky lightens with it. A full score opens the flag. */
export default function Peak({ score, say, party }: { score: number; say: string; party: boolean }) {
  const box = useRef<HTMLDivElement>(null), cv = useRef<HTMLCanvasElement>(null), [n, setN] = useState(0), [flat, setFlat] = useState(false), [on, setOn] = useState(false), [end, setEnd] = useState(false), [spot, setSpot] = useState<{ x: number; y: number; tall: number } | null>(null);
  useEffect(() => {
    let gone = false, s: Climb | null = null, eye: IntersectionObserver | undefined; const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const over = () => { if (gone) return; setN(score); setEnd(true); if (score) sound.done(); if (party) confetti(); if (score === 100) { const me = getMe(); void s?.summit(me ? firstName(me.name) : "100%"); } };
    void import("@/lib/climb").then(({ climb }) => {
      if (gone || !cv.current) return;
      s = climb(cv.current, { still, onSpot: (x, y, tall, who) => { if (!who) setSpot({ x, y, tall }); }, onStep: (k) => { if (score === 100 && k >= 24) return; setN(Math.min(score, Math.round((k / 24) * 100))); sound.step(Math.floor(k / 2.4)); try { navigator.vibrate?.(5); } catch {} } });
      if (!s) { setFlat(true); over(); return; }
      const climber = s; s.fire(0.35); s.view("wide", 0, 0.02); requestAnimationFrame(() => setOn(true)); eye = new IntersectionObserver(([e]) => climber.sleep(!e.isIntersecting)); eye.observe(box.current!);
      setTimeout(() => { if (!gone) void climber.reach(score / 100, 0.9 + score * 0.016).then(over); }, still ? 0 : 700);
    }).catch(() => { if (!gone) { setFlat(true); over(); } });
    return () => { gone = true; eye?.disconnect(); s?.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div ref={box} className={`peak ${on ? "on" : ""} ${flat ? "flat" : ""} ${end ? "end" : ""}`}>
      <canvas ref={cv} aria-hidden="true" />
      {spot ? <div className="spot-fire" aria-hidden="true" style={{ left: `${spot.x * 100}%`, top: `${spot.y * 100}%`, "--w": `${Math.round(spot.tall * 0.86)}px` } as React.CSSProperties}><Flame lit /></div> : null}
      {flat ? <><img className="night" src="/figures/gate-night.webp" alt="" /><Stairs value={score / 100} /></> : null}
      <b aria-label={`${score}%`} dir="ltr">{n}<small>%</small></b><p>{say}</p>
    </div>
  );
}
