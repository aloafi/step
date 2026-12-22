"use client";
import { play, setAuto, spot, stop, useVoice, type Piece } from "@/lib/voice";
import { startTrace } from "@/lib/trace";
import { useEffect } from "react";
import { Icon } from "./bits";
import Dial from "./Dial";

/** Reads its pieces aloud; a second tap stops. With `bar` it is the square button that also sets the speed. */
export function Say({ id, pieces, label = "استمع", bar = false, auto, resume = false }: { id: string; pieces: Piece[]; label?: string; bar?: boolean; auto?: boolean; resume?: boolean }) {
  const v = useVoice(), on = v.group === id;
  useEffect(startTrace, []);
  const at = resume && !on ? pieces.findIndex((p) => p.key === spot(id)) : -1, go = () => void play(id, pieces, Math.max(0, at));
  if (!bar) return <span className={`say ${on ? "on" : ""}`}><button type="button" className="talk bare" aria-pressed={on} aria-busy={on && v.waiting} aria-label={on ? "إيقاف القراءة" : label} onClick={(e) => { e.stopPropagation(); if (on) stop(); else go(); }}><Icon name={on ? "stop" : "sound"} size={20} /></button></span>;
  return (
    <span className={`say ${on ? "on" : ""}`}>
      <Dial on={on} waiting={v.waiting} rate={v.rate} label={at > 0 ? "أكمل الاستماع" : label} onTap={() => (on ? stop() : go())} onPick={go} />
      {at > 0 ? <button type="button" className="mini" onClick={() => void play(id, pieces)} aria-label="من البداية"><Icon name="again" size={20} /></button> : null}
      {auto !== undefined ? <button type="button" className="mini auto" dir="rtl" aria-pressed={auto} onClick={() => setAuto(!auto)}>تلقائي</button> : null}
    </span>
  );
}
