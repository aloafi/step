"use client";
import { setAuto, setRate, toggle, useVoice, type Piece } from "@/lib/voice";
import { startTrace } from "@/lib/trace";
import { useEffect } from "react";
import { Icon } from "./bits";

/** Reads its pieces aloud; a second tap stops. */
export function Say({ id, pieces, label, bar = false, auto }: { id: string; pieces: Piece[]; label?: string; bar?: boolean; auto?: boolean }) {
  const v = useVoice(), on = v.group === id;
  useEffect(startTrace, []);
  return (
    <span className={`say ${on ? "on" : ""}`} dir="rtl">
      <button type="button" className={label ? "talk" : "talk bare"} aria-pressed={on} aria-busy={on && v.waiting} aria-label={on ? "إيقاف القراءة" : label ?? "استمع"} onClick={(e) => { e.stopPropagation(); toggle(id, pieces); }}>
        <Icon name={on ? "stop" : "sound"} size={20} />{label ? <span>{on ? "إيقاف" : label}</span> : null}
      </button>
      {bar ? <button type="button" className="mini" onClick={setRate} aria-label={`سرعة القراءة ${v.rate}`}><bdi dir="ltr">{v.rate}×</bdi></button> : null}
      {bar && auto !== undefined ? <button type="button" className="mini" aria-pressed={auto} onClick={() => setAuto(!auto)}>تلقائي</button> : null}
    </span>
  );
}
