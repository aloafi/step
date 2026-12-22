"use client";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { erase, leave, Refused, rename, repass, strength } from "@/lib/account";
import { firstName, useMe } from "@/lib/me";
import { Icon } from "./bits";

const Welcome = lazy(() => import("./Welcome"));
const WHY: Partial<Record<Refused["why"], string>> = { wrong: "كلمة المرور غير صحيحة", weak: "كلمة المرور الجديدة سهلة أو نفس القديمة", slow: "محاولات كثيرة، جرّب بعد قليل", out: "اخرج وسجّل دخولك من جديد" };

/** The student's button on the home page. A guest gets the opening scene; a member gets their own card. */
export default function Account() {
  const me = useMe(), [gate, setGate] = useState(false), [card, setCard] = useState(false), [pop, setPop] = useState(false);
  useEffect(() => { if (document.documentElement.dataset.first) setGate(true); }, []);
  return (
    <>
      <button type="button" className={`me-btn ${me ? "in" : ""} ${pop ? "pop" : ""}`} onClick={() => (me ? setCard(true) : setGate(true))} aria-label={me ? `حسابك، ${me.name}` : "سجّل دخولك"}>{me ? <span>{[...firstName(me.name)][0]?.toUpperCase()}</span> : <Icon name="user" size={24} />}</button>
      {gate ? <Suspense fallback={null}><Welcome onDone={() => { setGate(false); setPop(true); }} /></Suspense> : null}
      {card && me ? <Card name={me.name} email={me.email} close={() => setCard(false)} /> : null}
    </>
  );
}

function Card({ name, email, close }: { name: string; email: string; close: () => void }) {
  const [view, setView] = useState<"" | "name" | "pass" | "erase">(""), [a, setA] = useState(""), [b, setB] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.querySelector<HTMLElement>("input, button")?.focus({ preventScroll: true }); }, [view]);
  const show = (v: typeof view) => { setView(v); setMsg(""); setA(v === "name" ? name : ""); setB(""); };
  const run = async (f: () => Promise<unknown>, after: () => void) => { if (busy) return; setBusy(true); setMsg(""); try { await f(); after(); } catch (x) { setMsg((x instanceof Refused && WHY[x.why]) || "تعذّر الاتصال، جرّب مرة ثانية"); } setBusy(false); };
  const send = (e: React.FormEvent) => { e.preventDefault(); if (view === "name") void run(() => rename(a.trim()), () => show("")); else if (view === "pass") void run(() => repass(a, b), () => { show(""); setMsg("تغيّرت كلمة المرور"); }); else void run(() => erase(a), close); };
  const ok = view === "name" ? a.trim().length >= 2 && a.trim() !== name : view === "pass" ? !!a && strength(b) >= 0.2 : !!a;
  return createPortal(
    <div className="modal" dir="rtl" onClick={(e) => { if (e.target === e.currentTarget) close(); }} onKeyDown={(e) => { if (e.key === "Escape") { if (view) show(""); else close(); } }}>
      <div role="dialog" aria-modal="true" aria-label="حسابك" className="card-me" ref={box}>
        <div className="who"><i aria-hidden="true">{[...firstName(name)][0]?.toUpperCase()}</i><div><h2>{name}</h2><p dir="ltr">{email}</p></div></div>
        {view ? (
          <form onSubmit={send} key={view}>
            {view === "name" ? <label>الاسم<input className="field" maxLength={30} autoComplete="given-name" dir="auto" value={a} onChange={(e) => setA(e.target.value)} /></label>
              : <><input className="sr" type="email" autoComplete="username" value={email} readOnly tabIndex={-1} aria-hidden="true" />
                {view === "erase" ? <p>يُحذف حسابك وكل تقدمك نهائيًا، وما نقدر نرجّعه.</p> : null}
                <label>{view === "pass" ? "كلمة المرور الحالية" : "كلمة المرور للتأكيد"}<input className="field" type="password" dir="ltr" autoComplete="current-password" value={a} onChange={(e) => setA(e.target.value)} /></label>
                {view === "pass" ? <label>كلمة المرور الجديدة<input className="field" type="password" dir="ltr" maxLength={64} autoComplete="new-password" placeholder="8 خانات أو أكثر" value={b} onChange={(e) => setB(e.target.value)} /></label> : null}</>}
            {msg ? <p className="warn" role="alert">{msg}</p> : null}
            <div className="row"><button type="button" className="btn ghost" onClick={() => show("")}>رجوع</button><button className={`btn ${view === "erase" ? "c-red" : "c-green"}`} disabled={!ok || busy}>{view === "erase" ? "احذف الحساب" : "احفظ"}</button></div>
          </form>
        ) : (
          <>
            {msg ? <p className="fine-ok" role="status">{msg}</p> : null}
            <button type="button" className="me-line" onClick={() => show("name")}>غيّر الاسم</button>
            <button type="button" className="me-line" onClick={() => show("pass")}>غيّر كلمة المرور</button>
            <button type="button" className="me-line" disabled={busy} onClick={() => void run(leave, close)}>سجّل الخروج</button>
            <button type="button" className="me-line red" onClick={() => show("erase")}>احذف الحساب</button>
          </>
        )}
      </div>
    </div>, document.body);
}
