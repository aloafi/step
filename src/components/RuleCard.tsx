"use client";
import { useEffect } from "react";
import { createPortal } from "react-dom";
import { SKILLS } from "@/lib/skills";
import { Icon } from "./bits";

const AR = /[\u0600-\u06ff]/;
/** The rule as a picture: the pieces of the pattern drop in one after another, then the example lights up. */
export function Rules({ id }: { id: string }) {
  let n = 0;
  return (
    <div className="rules">
      {SKILLS[id].rules.map((r, i) => (
        <div className="rule" key={i}>
          <p>{r.when}</p>
          <div className="pattern" dir="ltr">{r.form.split(/\s*([+|,?/=])\s*/).filter(Boolean).map((x, k) => /^[+|,?/=]$/.test(x) ? <i key={k} className={x === "|" ? "or" : ""}>{x === "|" ? "" : x}</i> : <b key={k} dir={AR.test(x) ? "rtl" : "ltr"} className={AR.test(x) ? "word" : /V\d|V-ing|^V$/.test(x) ? "v" : /^S$|^[AB]$/.test(x) ? "s" : ""} style={{ "--k": n++ } as React.CSSProperties}>{x}</b>)}</div>
          <span className="ex" dir={AR.test(r.ex) ? "rtl" : "ltr"} style={{ "--k": n + 1 } as React.CSSProperties}>{r.ex.split("*").map((x, k) => (k % 2 ? <mark key={k}>{x}</mark> : x))}</span>
        </div>
      ))}
    </div>
  );
}

export default function RuleCard({ id, close, children }: { id: string; close: () => void; children?: React.ReactNode }) {
  useEffect(() => { const h = (e: KeyboardEvent) => { if (e.key === "Escape") close(); }; addEventListener("keydown", h); return () => removeEventListener("keydown", h); }, [close]);
  const s = SKILLS[id]; if (!s) return null;
  return createPortal(
    <div className="modal" dir="rtl" onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div role="dialog" aria-modal="true" aria-label={s.name} className="rule-card">
        <header><h2 dir="auto">{s.name}</h2><button type="button" className="icon-btn" aria-label="إغلاق" onClick={close} autoFocus><Icon name="close" /></button></header>
        <Rules id={id} />
        {children}
        <small>شرح مولّد بالذكاء الاصطناعي</small>
      </div>
    </div>, document.body);
}
