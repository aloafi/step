"use client";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { keepWord, loadMine, rateWord, useLoad } from "@/lib/api";
import { SET, type Word } from "@/lib/types";
import type { TextWord } from "@/lib/textwords";
import { Rich, Stairs, Top } from "./bits";
import { Say } from "./Say";
import { Cards, line, Quiz, words as count } from "./Vocab";
import Wave from "./Wave";

const KEY = "step-text-words", known = (): string[] => { try { const x = JSON.parse(localStorage.getItem(KEY) ?? "[]"); return Array.isArray(x) ? x : []; } catch { return []; } };
// words whose meanings touch: one is never a wrong choice for the other
const KIN = ["country nation national", "global worldwide international", "usually generally especially", "consist contain involve", "power force energy", "method technique process approach", "business commercial trade industry", "increase growth gain grow", "improve develop development", "region area field site center", "society community social culture", "result effect influence affect cause", "suggest consider believe", "condition situation case instance", "huge wide major significant mass", "seem appear", "create produce manufacture establish production", "highly quite rather relatively", "amount rate level average total percent", "specific certain individual personal", "role function", "damage attack suffer", "allow enable support", "describe report record", "compare relate link associated", "remain continue exist", "goal demand", "medicine treatment medical treat", "action act activity", "basic major key common", "present introduce provide"].map((g) => g.split(" "));
const kin = (a: string, b: string) => KIN.some((g) => g.includes(a) && g.includes(b));
const inTexts = (n: number) => `${n} ${n <= 10 ? "قطع" : "قطعة"}`;
/** The words met in the most reading passages, in sets like the synonyms. A known one is only remembered on the device; a hard one joins the student's own words, where it comes back on its day. */
export default function TextWords({ words, texts }: { words: TextWord[]; texts: number }) {
  const at = useSearchParams(), n = Number(at.get("n")) || 0, mode = at.get("mode") ?? "";
  const [sure, setSure] = useState<Set<string>>(new Set()), mine = useLoad(loadMine, [mode]).data;
  useEffect(() => setSure(new Set(known())), [n, mode]);
  const own = useMemo(() => new Map((mine ?? []).map((w) => [w.w, w])), [mine]);
  const all = useMemo<Word[]>(() => words.map((x) => ({ id: `my:${x.w}`, w: x.w, s: x.ar, ar: null, ai: true, ex: x.ex, lvl: 0, x: 0, seen: false, clip: `t-${x.w}` })), [words]);
  const mark = (w: Word, good: boolean) => {
    const now = known(), had = own.has(w.w); try { localStorage.setItem(KEY, JSON.stringify(good ? [...new Set([...now, w.w])] : now.filter((x) => x !== w.w))); } catch {}
    if (good) { if (had) rateWord(w, true); return; }
    void (had ? Promise.resolve() : keepWord(w.w, true, w.ex ?? "")).then(() => rateWord(w, false)).catch(() => {});
  };
  const sets = Array.from({ length: Math.ceil(all.length / SET) }, (_, i) => all.slice(i * SET, i * SET + SET)), list = sets[n - 1], back = `/vocab/texts${list ? `?n=${n}` : ""}`;
  if (list && mode === "cards") return <Cards key={`c${n}`} list={list} back={back} mark={mark} />;
  if (list && mode === "quiz") return <Quiz key={`q${n}`} list={list} all={all} back={back} mark={mark} kin={kin} />;
  const state = (w: Word) => (sure.has(w.w) || (own.get(w.w)?.lvl ?? 0) >= 3 ? "up" : own.has(w.w) ? "low" : "");
  return (
    <div className="page c-violet">
      <Top back={list ? "/vocab/texts" : "/s/vocabulary"} />
      <div className="head"><div><h1>كلمات القطع{list ? <>{" "}<bdi>{String(n).padStart(2, "0")}</bdi></> : null}</h1><p>{list ? count(list.length) : `أكثر ${words.length} كلمة تكرارًا في ${texts} قطعة`}</p></div></div>
      {list ? <>
        <div className="row"><Link className="btn c-violet" href={`${back}&mode=cards`}>بطاقات</Link><Link className="btn ghost" href={`${back}&mode=quiz`}>اختيار من متعدد</Link></div>
        <ul className="words">{list.map((w, i) => <li key={w.id}><Say id={`v:${w.id}`} pieces={line(w)} /><b data-say={`${w.id}.w`}><Rich text={w.w} words /></b><span dir="rtl" lang="ar">{w.s}</span><small dir="rtl">في {inTexts(words[(n - 1) * SET + i].n)}</small><i className={state(w)} role="img" aria-label={state(w) === "up" ? "محفوظة" : state(w) ? "صعبة" : "جديدة"} /></li>)}</ul>
        <p className="note">المعاني بالذكاء الاصطناعي</p>
      </> : <div className="models">
        {sets.map((s, i) => { const r = s.filter((w) => state(w) === "up").length / s.length; return (
          <Link key={i} href={`/vocab/texts?n=${i + 1}`} aria-label={`كلمات القطع ${i + 1}، ${count(s.length)}`} className={`model ${r === 1 ? "done" : ""}`}><Wave value={r} /><span className="t"><b>{String(i + 1).padStart(2, "0")}</b><Stairs value={r} /></span><span className="n" dir="ltr">{s.slice(0, 2).map((w) => w.w).join(", ")}</span></Link>
        ); })}
      </div>}
    </div>
  );
}
