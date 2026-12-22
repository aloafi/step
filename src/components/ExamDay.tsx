"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

const today = () => { const d = new Date(); return new Date(d.getFullYear(), d.getMonth(), d.getDate()); };
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const left = (s: string) => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); return m ? Math.round((new Date(+m[1], +m[2] - 1, +m[3]).getTime() - today().getTime()) / 864e5) : -1; };
const days = (n: number) => (n === 1 ? "يوم واحد" : n === 2 ? "يومان" : n <= 10 ? `${n} أيام` : n < 100 ? `${n} يومًا` : `${n} يوم`);

/** Days left to the student's own exam. Kept on the device; a past date removes itself. */
export default function ExamDay({ flag, all }: { flag: React.CSSProperties; all: boolean }) {
  const [date, setDate] = useState(""), [open, setOpen] = useState(false), [draft, setDraft] = useState("");
  useEffect(() => { try { const s = localStorage.getItem("step-exam") ?? ""; if (left(s) >= 0) setDate(s); else localStorage.removeItem("step-exam"); } catch {} }, []);
  const put = (s: string) => { setDate(s); setOpen(false); try { if (s) localStorage.setItem("step-exam", s); else localStorage.removeItem("step-exam"); } catch {} };
  const n = date ? left(date) : -1, edit = () => { setDraft(date); setOpen(true); };
  return (
    <>
      <button type="button" className={`stop flag-stop ${n >= 0 ? "set" : ""} ${all ? "ok" : ""}`} style={flag} onClick={edit} aria-label={n > 0 ? `باقي على اختبارك ${days(n)}` : n === 0 ? "اختبارك اليوم، بالتوفيق" : "متى اختبارك؟"}><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 21V3" /><path className="cloth" d="M6 4c4-2 7 2 12 0v8c-5 2-8-2-12 0z" /></svg></span><small>{n > 0 ? days(n) : n === 0 ? "اليوم" : "موعدك؟"}</small></button>
      {open ? createPortal(
        <div className="modal" dir="rtl" onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }} onKeyDown={(e) => { if (e.key === "Escape") setOpen(false); }}>
          <form role="dialog" aria-modal="true" aria-label="موعد اختبارك" onSubmit={(e) => { e.preventDefault(); if (left(draft) >= 0) put(draft); }}>
            <h2>متى اختبارك؟</h2>
            <input className="field" type="date" aria-label="تاريخ الاختبار" required min={iso(today())} value={draft} onChange={(e) => setDraft(e.target.value)} />
            <div className="row"><button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => (date ? put("") : setOpen(false))}>{date ? "احذف الموعد" : "إلغاء"}</button><button className="btn" style={{ flex: 1 }} disabled={left(draft) < 0}>احفظ</button></div>
          </form>
        </div>, document.body) : null}
    </>
  );
}
