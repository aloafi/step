"use client";
import { useState } from "react";
import { createPortal } from "react-dom";
import { student } from "@/lib/api";

const KINDS = [["answer", "الإجابة غير صحيحة"], ["text", "السؤال ناقص أو غير واضح"], ["voice", "الصوت فيه مشكلة"]] as const;
/** One quiet link after an answer; the report goes to the admin page. */
export default function Report({ id }: { id: string }) {
  const [step, setStep] = useState<"" | "ask" | "busy" | "sent">(""), [kind, setKind] = useState(""), [note, setNote] = useState(""), [err, setErr] = useState(false);
  const send = async () => { setStep("busy"); setErr(false); try { await student("report_question", { p_question: id, p_kind: kind, p_note: note || null }); setStep("sent"); } catch { setErr(true); setStep("ask"); } };
  if (step === "sent") return <p className="report" dir="rtl" role="status">وصل بلاغك، شكرًا لك</p>;
  return (
    <div className="report" dir="rtl">
      <button type="button" className="textlink" onClick={() => setStep("ask")}>بلّغ عن خطأ</button>
      {step ? createPortal(
        <div className="modal" dir="rtl" onClick={(e) => { if (e.target === e.currentTarget) setStep(""); }} onKeyDown={(e) => { e.stopPropagation(); if (e.key === "Escape") setStep(""); }}>
          <div role="dialog" aria-modal="true" aria-label="بلّغ عن خطأ">
            <h2>ما المشكلة؟</h2>
            <div className="picks" role="radiogroup" aria-label="نوع المشكلة">{KINDS.map(([k, t]) => <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => setKind(k)}>{t}</button>)}</div>
            <textarea className="field" maxLength={300} placeholder="اكتب التفاصيل إن أردت" aria-label="التفاصيل" value={note} onChange={(e) => setNote(e.target.value)} />
            {err ? <div className="warn" role="alert">لم يصل البلاغ، حاول مرة أخرى</div> : null}
            <div className="row"><button type="button" className="btn ghost" style={{ flex: 1 }} onClick={() => setStep("")}>إلغاء</button><button type="button" className="btn" style={{ flex: 1 }} disabled={!kind || step === "busy"} aria-busy={step === "busy"} onClick={() => void send()}>أرسل</button></div>
          </div>
        </div>, document.body,
      ) : null}
    </div>
  );
}
