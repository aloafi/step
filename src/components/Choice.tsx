"use client";
import { useRef } from "react";
import { Icon } from "./bits";

/** An option that can be ruled out, the way it is done with a pencil: drag it sideways and the line follows the finger. With a mouse or keyboard, the small button does it. */
export default function Choice({ out, onOut, locked, label, children }: { out: boolean; onOut: (v: boolean) => void; locked: boolean; label: string; children: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null), grab = useRef<{ x: number; id: number; on: boolean } | null>(null), slid = useRef(false);
  const lean = (dx: number, back = false) => { const b = box.current; if (!b) return; b.classList.toggle("back", back); b.style.setProperty("--dx", `${Math.sign(dx) * Math.min(44, Math.abs(dx) * 0.45)}px`); b.style.setProperty("--cut", String(out ? 1 - Math.min(1, Math.abs(dx) / 80) : Math.min(1, Math.abs(dx) / 80))); };
  const rest = () => { const b = box.current; if (!b) return; b.classList.add("back"); b.style.removeProperty("--dx"); b.style.removeProperty("--cut"); };
  return (
    <div ref={box} className={`choice ${out ? "out" : ""}`}
      onPointerDown={(e) => { slid.current = false; if (locked || e.button || e.pointerType === "mouse") return; grab.current = { x: e.clientX, id: e.pointerId, on: false }; }}
      onPointerMove={(e) => { const g = grab.current; if (!g) return; const dx = e.clientX - g.x; if (!g.on && Math.abs(dx) > 12) { g.on = slid.current = true; try { box.current?.setPointerCapture(g.id); } catch {} } if (g.on) lean(dx); }}
      onPointerUp={(e) => { const g = grab.current; grab.current = null; if (!g?.on) return; rest(); if (Math.abs(e.clientX - g.x) > 64) { onOut(!out); try { navigator.vibrate?.(10); } catch {} } }}
      onPointerCancel={() => { if (grab.current?.on) rest(); grab.current = null; }}
      onClickCapture={(e) => { if (slid.current) { e.stopPropagation(); e.preventDefault(); slid.current = false; } }}>
      {children}
      {!locked ? <button type="button" className="rule-out" aria-pressed={out} aria-label={`${out ? "أعد" : "استبعد"} الخيار ${label}`} title={out ? "أعد الخيار" : "استبعد الخيار"} onClick={() => onOut(!out)}><Icon name={out ? "again" : "cross"} size={18} /></button> : null}
    </div>
  );
}
