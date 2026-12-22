"use client";
import { play, setAuto, setRate, spot, stop, useVoice, type Piece } from "@/lib/voice";
import { startTrace } from "@/lib/trace";
import { useEffect } from "react";
import { Icon } from "./bits";

/** Reads its pieces aloud; a second tap stops. */
export function Say({ id, pieces, label, bar = false, auto, resume = false }: { id: string; pieces: Piece[]; label?: string; bar?: boolean; auto?: boolean; resume?: boolean }) {
  const v = useVoice(), on = v.group === id;
  useEffect(startTrace, []);
  const at = resume && !on ? pieces.findIndex((p) => p.key === spot(id)) : -1, text = on ? "إيقاف" : at > 0 ? "أكمل الاستماع" : label;
  return (
    <span className={`say ${on ? "on" : ""}`} dir="rtl">
      <button type="button" className={label ? "talk" : "talk bare"} aria-pressed={on} aria-busy={on && v.waiting} aria-label={on ? "إيقاف القراءة" : text ?? "استمع"} onClick={(e) => { e.stopPropagation(); if (on) stop(); else void play(id, pieces, Math.max(0, at)); }}>
        <Icon name={on ? "stop" : "sound"} size={20} />{label ? <span>{text}</span> : null}
      </button>
      {at > 0 ? <button type="button" className="mini" onClick={() => void play(id, pieces)} aria-label="من البداية"><Icon name="again" size={20} /></button> : null}
      {bar ? <button type="button" className="mini" onClick={setRate} aria-label={`سرعة القراءة ${v.rate}`}><bdi dir="ltr">{v.rate}×</bdi></button> : null}
      {bar && auto !== undefined ? <button type="button" className="mini" aria-pressed={auto} onClick={() => setAuto(!auto)}>تلقائي</button> : null}
    </span>
  );
}
