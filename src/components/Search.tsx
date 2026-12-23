"use client";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { rpc } from "@/lib/api";
import { Icon, plain, times, Top } from "./bits";

type Found = { passages: { id: string; m: string; title: string; en: string | null; ar: string | null }[]; questions: { id: string; m: string; title: string; text: string; n: number }[] };
const past = (): string[] => { try { const x = JSON.parse(localStorage.getItem("step-finds") ?? "[]"); return Array.isArray(x) ? x.filter((t) => typeof t === "string").slice(0, 6) : []; } catch { return []; } };
/** the words that were looked for, in the colour the site uses for what matters right now */
function Lit({ text, word }: { text: string; word: string }) {
  const parts = word.split(/\s+/).filter((w) => w.length > 1).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")); if (!parts.length) return <>{text}</>;
  return <>{text.split(new RegExp(`(${parts.join("|")})`, "gi")).map((t, i) => (i % 2 ? <em key={i}>{t}</em> : t))}</>;
}
/** Finds a passage by its name or a question by any words in it, and opens it in place. */
export default function Search({ top = [] }: { top?: { t: string; n: number }[] }) {
  const [from, setFrom] = useState("/"), field = useRef<HTMLInputElement>(null), [q, setQ] = useState(""), [got, setGot] = useState<{ for: string; r: Found } | null>(null), [bad, setBad] = useState(false), [old, setOld] = useState<string[]>([]);
  useEffect(() => { setOld(past()); const asked = new URLSearchParams(location.search).get("q"); if (asked) { setFrom("/s/reading"); setQ(asked.slice(0, 80)); field.current?.blur(); } }, []); // sent here with a word: the results matter, not the keyboard
  const word = q.trim();
  useEffect(() => {
    setBad(false); if (word.length < 2) { setGot(null); return; }
    let on = true; const t = setTimeout(() => { rpc<Found>("search", { p_q: word }).then((r) => { if (on) setGot({ for: word, r }); }).catch(() => { if (on) setBad(true); }); }, 250);
    return () => { on = false; clearTimeout(t); };
  }, [word]);
  const r = got?.r;
  // only a search that led somewhere is remembered
  const led = () => { try { localStorage.setItem("step-finds", JSON.stringify([word, ...past().filter((x) => x !== word)].slice(0, 6))); } catch {} };
  return (
    <div className="page">
      <Top back={from} />
      <h1 className="sr">البحث</h1>
      <input className="field find" type="search" autoFocus ref={field} enterKeyHint="search" placeholder="اسم القطعة أو كلمة من السؤال" aria-label="البحث" dir={q ? "auto" : "rtl"} value={q} onChange={(e) => setQ(e.target.value)} />
      {!word && old.length ? <div className="olds" role="group" aria-label="بحثت عنه سابقًا">{old.map((x) => <button key={x} type="button" onClick={() => setQ(x)}><Icon name="clock" size={17} /><bdi>{x}</bdi></button>)}</div> : null}
      {!word && top.length ? <section className="tops"><h2>القطع الأكثر تكرارًا</h2>{top.map((x, i) => <button key={x.t} type="button" onClick={() => setQ(x.t)} style={{ "--v": x.n / top[0].n, "--i": i } as React.CSSProperties}><bdi>{x.t}</bdi><small>{x.n} {x.n > 10 ? "نموذجًا" : "نماذج"}</small></button>)}</section> : null}
      <div aria-live="polite" aria-busy={word.length > 1 && got?.for !== word && !bad} className="found">
        {bad ? <p className="note">تعذّر البحث، تأكد من الاتصال</p> : null}
        {r && !r.passages.length && !r.questions.length ? <div className="empty"><strong>لا توجد نتائج</strong></div> : null}
        {r?.passages.length ? <><h2>القطع</h2><div className="bars">{r.passages.map((p, i) => <Link key={p.id} href={`/m/${p.m}/${p.id}`} className={`bar h${i % 8}`} onClick={led}><span className="name" dir="auto"><Lit text={p.en || p.ar || p.title} word={word} /></span><span className="cnt" dir="ltr">{p.title}</span></Link>)}</div></> : null}
        {r?.questions.length ? <><h2>الأسئلة</h2>{r.questions.map((x) => <Link key={x.id} href={`/m/${x.m}/play?mode=learning&q=${x.id}`} className="hit" onClick={led}><span dir="auto"><Lit text={plain(x.text)} word={word} /></span><small><bdi>{x.title}</bdi>{x.n > 1 ? `، ${times(x.n)}` : ""}</small></Link>)}</> : null}
      </div>
    </div>
  );
}
