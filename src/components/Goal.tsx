"use client";
import { useEffect, useRef, useState } from "react";

const num = (n: number) => n.toLocaleString("en-US");
const stride = (n: number) => (n < 50 ? 5 : n < 200 ? 10 : n < 1000 ? 50 : 100);

/** "الهدف 50": hovering or tapping the number opens a small bubble that changes it. */
export default function Goal({ value, min, max, onChange }: { value: number; min: number; max: number; onChange: (n: number) => void }) {
  const [open, setOpen] = useState(false), [draft, setDraft] = useState<string | null>(null), box = useRef<HTMLSpanElement>(null);
  const put = (n: number) => { setDraft(null); if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, Math.round(n)))); };
  const move = (up: boolean) => { const s = stride(up ? value : value - 1); put(up ? (Math.floor(value / s) + 1) * s : (Math.ceil(value / s) - 1) * s); };
  const commit = () => { if (draft !== null) { if (draft) put(Number(draft)); else setDraft(null); } };
  useEffect(() => {
    if (!open) return;
    const out = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); }, esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    addEventListener("pointerdown", out); addEventListener("keydown", esc); return () => { removeEventListener("pointerdown", out); removeEventListener("keydown", esc); };
  }, [open]);
  return (
    <span className="goal" ref={box} onPointerEnter={(e) => { if (e.pointerType === "mouse") setOpen(true); }}
      onPointerLeave={(e) => { if (e.pointerType === "mouse" && document.activeElement?.tagName !== "INPUT") setOpen(false); }}>
      الهدف <button type="button" className="aim" aria-expanded={open} aria-label={`الهدف ${value}، غيّره`} onClick={() => setOpen(true)}>{num(value)}</button>
      {open ? (
        <span className="bubble" role="group" aria-label="غيّر هدفك" dir="ltr">
          <span>
            <button type="button" aria-label="أقل" disabled={value <= min} onClick={() => move(false)}>−</button>
            <input inputMode="numeric" aria-label="هدف الأسئلة" value={draft ?? String(value)} onFocus={(e) => e.target.select()} onBlur={commit}
              onChange={(e) => setDraft(e.target.value.replace(/[\u0660-\u0669\u06f0-\u06f9]/g, (c) => String(c.charCodeAt(0) & 15)).replace(/\D/g, "").slice(0, 5))}
              onKeyDown={(e) => { if (e.key === "Enter") { commit(); setOpen(false); } else if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); move(e.key === "ArrowUp"); } }} />
            <button type="button" aria-label="أكثر" disabled={value >= max} onClick={() => move(true)}>+</button>
          </span>
        </span>
      ) : null}
    </span>
  );
}
