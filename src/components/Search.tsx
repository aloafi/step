"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { rpc } from "@/lib/api";
import { count, plain, times, Top } from "./bits";

type Found = { passages: { id: string; m: string; title: string; en: string | null; ar: string | null }[]; questions: { id: string; m: string; title: string; text: string; n: number }[] };
/** Finds a passage by its name or a question by any words in it, and opens it in place. */
export default function Search() {
  const [q, setQ] = useState(""), [got, setGot] = useState<{ for: string; r: Found } | null>(null), [bad, setBad] = useState(false);
  const word = q.trim();
  useEffect(() => {
    setBad(false); if (word.length < 2) { setGot(null); return; }
    let on = true; const t = setTimeout(() => { rpc<Found>("search", { p_q: word }).then((r) => { if (on) setGot({ for: word, r }); }).catch(() => { if (on) setBad(true); }); }, 250);
    return () => { on = false; clearTimeout(t); };
  }, [word]);
  const r = got?.r;
  return (
    <div className="page">
      <Top back="/" />
      <h1 className="sr">البحث</h1>
      <input className="field find" type="search" autoFocus enterKeyHint="search" placeholder="اسم القطعة أو كلمة من السؤال" aria-label="البحث" dir={q ? "auto" : "rtl"} value={q} onChange={(e) => setQ(e.target.value)} />
      <div aria-live="polite" aria-busy={word.length > 1 && got?.for !== word && !bad} className="found">
        {bad ? <p className="note">تعذّر البحث، تأكد من الاتصال</p> : null}
        {r && !r.passages.length && !r.questions.length ? <div className="empty"><strong>لا توجد نتائج</strong></div> : null}
        {r?.passages.length ? <><h2>القطع</h2><div className="bars">{r.passages.map((p, i) => <Link key={p.id} href={`/m/${p.m}/${p.id}`} className={`bar h${i % 8}`}><span className="name" dir="auto">{p.en || p.ar || p.title}</span><span className="cnt" dir="ltr">{p.title}</span></Link>)}</div></> : null}
        {r?.questions.length ? <><h2>الأسئلة</h2>{r.questions.map((x) => <Link key={x.id} href={`/m/${x.m}/play?mode=learning&q=${x.id}`} className="hit"><span dir="auto">{plain(x.text)}</span><small><bdi>{x.title}</bdi>{x.n > 1 ? `، ${times(x.n)}` : ""}</small></Link>)}</> : null}
      </div>
    </div>
  );
}
