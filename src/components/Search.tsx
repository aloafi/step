"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { rpc } from "@/lib/api";
import { around, pattern } from "@/lib/find";
import { topics } from "@/lib/topics";
import { Icon, Loading, plain, times, Top } from "./bits";

type Found = {
  passages: { id: string; m: string; title: string; en: string | null; ar: string | null; /** the line it was found in, when that is not its name */ at?: string | null }[];
  questions: { id: string; m: string; title: string; text: string; n: number; /** its Arabic, when that is where it was found */ at?: string | null }[];
  /** nothing has these words: these are the closest */ near?: boolean; /** the words as they were looked for */ terms?: string[];
};
/** what was already looked for on this visit comes back at once */
const known = new Map<string, Found>();
const past = (): string[] => { try { const x = JSON.parse(localStorage.getItem("step-finds") ?? "[]"); return Array.isArray(x) ? x.filter((t) => typeof t === "string").slice(0, 6) : []; } catch { return []; } };
/** the words that were looked for, in the colour the site uses for what matters right now */
const Lit = ({ text, find }: { text: string; find: RegExp | null }) => <>{find ? text.split(find).map((t, i) => (i % 2 ? <em key={i}>{t}</em> : t)) : text}</>;
/** Finds a passage by its name or a question by any words in it, and opens it in place. */
export default function Search({ top = [] }: { top?: { t: string; n: number }[] }) {
  const [from, setFrom] = useState("/"), field = useRef<HTMLInputElement>(null), [q, setQ] = useState(""), [got, setGot] = useState<{ for: string; r: Found } | null>(null), [bad, setBad] = useState(false), [old, setOld] = useState<string[]>([]);
  useEffect(() => { setOld(past()); const asked = new URLSearchParams(location.search).get("q"); if (asked) { setFrom("/s/reading"); setQ(asked.slice(0, 80)); field.current?.blur(); } }, []); // sent here with a word: the results matter, not the keyboard
  const word = q.trim();
  useEffect(() => {
    setBad(false); if (word.length < 2) { setGot(null); return; }
    const had = known.get(word); if (had) return setGot({ for: word, r: had });
    let on = true; const t = setTimeout(() => { rpc<Found>("search", { p_q: word }).then((r) => { known.set(word, r); if (on) setGot({ for: word, r }); }).catch(() => { if (on) setBad(true); }); }, 180);
    return () => { on = false; clearTimeout(t); };
  }, [word]);
  const r = got?.r, find = useMemo(() => pattern(r?.near ? [] : r?.terms ?? got?.for.split(/\s+/) ?? []), [r, got?.for]);
  const rules = useMemo(() => topics(word), [word]); // known here, so they stand before the answer comes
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
        {rules.length ? <nav className="topics" aria-label="القواعد">{rules.map((x) => <Link key={x.id} href={x.id ? `/rules#${x.id}` : "/rules"} onClick={led}><Icon name="book" size={20} /><b dir="auto">{x.name}</b></Link>)}</nav> : null}
        {word.length > 1 && !r && !bad ? <Loading /> : null}
        {bad ? <p className="note">تعذّر البحث، تأكد من الاتصال</p> : null}
        {r && !r.passages.length && !r.questions.length && !rules.length ? <div className="empty"><strong>لا توجد نتائج</strong></div> : null}
        {r?.passages.length ? <><h2>{r.near ? "أقرب النتائج" : "القطع"}</h2><div className="bars">{r.passages.map((p, i) => <Link key={p.id} href={`/m/${p.m}/${p.id}`} className={`bar h${i % 8}`} onClick={led}><span className="name"><bdi><Lit text={p.en || p.ar || p.title} find={find} /></bdi>{p.at || (p.en && p.ar) ? <small dir="auto"><Lit text={p.at ? around(p.at, find) : p.ar!} find={find} /></small> : null}</span><span className="cnt" dir="ltr">{p.title}</span></Link>)}</div></> : null}
        {r?.questions.length ? <><h2>الأسئلة</h2>{r.questions.map((x) => <Link key={x.id} href={`/m/${x.m}/play?mode=learning&q=${x.id}`} className="hit" onClick={led}><span dir="auto"><Lit text={plain(x.text)} find={find} />{x.at ? <small dir="rtl"><Lit text={around(x.at, find)} find={find} /></small> : null}</span><small><bdi>{x.title}</bdi>{x.n > 1 ? `، ${times(x.n)}` : ""}</small></Link>)}</> : null}
      </div>
    </div>
  );
}
