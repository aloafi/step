"use client";
import { SKILLS } from "@/lib/skills";
import { Icon } from "./bits";
import Modal from "./Modal";

const AR = /[\u0600-\u06ff]/;
/** The rule as a picture: the pieces of the pattern drop in one after another, then the example lights up. The one the question is about (`at`) comes first. */
export function Rules({ id, at = -1 }: { id: string; at?: number }) {
  let n = 0;
  const all = SKILLS[id].rules, list = all[at] ? [all[at], ...all.filter((_, i) => i !== at)] : all;
  return (
    <div className={`rules ${all[at] ? "sure" : ""}`}>
      {list.map((r, i) => (
        <div className="rule" key={i}>
          <p>{r.when}</p>
          <div className="pattern" dir="ltr">{r.form.split(/\s*([+|,?/=])\s*/).filter(Boolean).map((x, k) => /^[+|,?/=]$/.test(x) ? <i key={k} className={x === "|" ? "or" : ""}>{x === "|" ? "" : x}</i> : <b key={k} dir={AR.test(x) ? "rtl" : "ltr"} className={AR.test(x) ? "word" : /V\d|V-ing|^V$/.test(x) ? "v" : /^S$|^[AB]$/.test(x) ? "s" : ""} style={{ "--k": n++ } as React.CSSProperties}>{x}</b>)}</div>
          <span className="ex" dir={AR.test(r.ex) ? "rtl" : "ltr"} style={{ "--k": n + 1 } as React.CSSProperties}>{r.ex.split("*").map((x, k) => (k % 2 ? <mark key={k}>{x}</mark> : x))}</span>
        </div>
      ))}
    </div>
  );
}

export default function RuleCard({ id, at, close, children }: { id: string; at?: number; close: () => void; children?: React.ReactNode }) {
  const s = SKILLS[id]; if (!s) return null;
  return (
    <Modal label={s.name} close={close} className="rule-card">
        <header><h2 dir="auto">{s.name}</h2><button type="button" className="icon-btn" aria-label="إغلاق" onClick={close} autoFocus><Icon name="close" /></button></header>
        <Rules id={id} at={at} />
        {children}
        <small>شرح مولّد بالذكاء الاصطناعي</small>
    </Modal>
  );
}
