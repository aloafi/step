"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { rateWord as rate } from "@/lib/api";
import { sound } from "@/lib/sound";
import type { Word } from "@/lib/types";
import { play, stop, useVoice } from "@/lib/voice";
import { confetti, Icon, Meaning } from "./bits";
import Track from "./Track";

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
/** ten single words: the ones that went wrong, then new ones, then the rest */
const pick = (all: Word[]) => shuffle(all.filter((w) => /^[a-z]{4,11}$/i.test(w.w.trim()))).sort((a, b) => rank(a) - rank(b)).slice(0, 10);
const rank = (w: Word) => (w.x && w.lvl < 2 ? 0 : !w.seen ? 1 : 2);

/** Hear a word, then build it letter by letter. The letters fly to their places. */
export default function Spell({ all, back }: { all: Word[]; back: string }) {
  const [round, setRound] = useState(0);
  return <Round key={round} list={useMemo(() => pick(all), [all, round])} back={back} again={() => setRound(round + 1)} />; // eslint-disable-line react-hooks/exhaustive-deps
}

function Round({ list, back, again }: { list: Word[]; back: string; again: () => void }) {
  const [i, setI] = useState(0), [run, setRun] = useState(0), [out, setOut] = useState(0), [marks, setMarks] = useState<boolean[]>([]);
  const w = list[i];
  useEffect(() => stop, []);
  if (!w) { const ok = marks.filter(Boolean).length; return <End list={list} marks={marks} ok={ok} back={back} again={again} />; }
  const done = (clean: boolean) => { rate(w, clean); setMarks([...marks, clean]); if (clean) { setRun(run + 1); sound.good(run + 1); } else { if (run >= 3) setOut(out + 1); setRun(0); sound.good(1); } };
  return (
    <div className="player c-orange">
      <header className="ptop"><Link className="icon-btn" href={back} aria-label="خروج"><Icon name="close" /></Link><Track done={marks.length} of={list.length} run={run} out={out} /><span className="count" dir="ltr">{i + 1} / {list.length}</span></header>
      <One key={w.id} w={w} done={done} next={() => { stop(); setI(i + 1); }} />
    </div>
  );
}

function One({ w, done, next }: { w: Word; done: (clean: boolean) => void; next: () => void }) {
  const word = w.w.trim().toLowerCase(), tiles = useMemo(() => { let t = shuffle([...word].map((c, k) => ({ c, k }))); if (t.map((x) => x.c).join("") === word) t = t.reverse(); return t; }, [word]);
  const [used, setUsed] = useState<number[]>([]), [miss, setMiss] = useState(0), [here, setHere] = useState(0), [bad, setBad] = useState<[number, number] | null>(null), [hint, setHint] = useState(false);
  const voice = useVoice(), group = `s:${w.id}`, on = voice.group === group, box = useRef<HTMLDivElement>(null), over = used.length === word.length;
  const say = useCallback(() => void play(group, [{ key: `${w.id}.w`, text: w.w, clip: `${w.id}.w` }]), [group, w]);
  useEffect(() => { const t = setTimeout(say, 350); return () => clearTimeout(t); }, [say]);
  const tap = (k: number) => {
    if (over || used.includes(k)) return;
    const at = used.length;
    if (tiles[k].c !== word[at]) { setMiss(miss + 1); setHere(here + 1); setBad([k, performance.now()]); sound.bad(); try { navigator.vibrate?.([18, 50, 18]); } catch {} return; }
    // the letter leaves its tile and lands in its place
    const from = box.current?.querySelector(`[data-tile="${k}"]`)?.getBoundingClientRect();
    const all = [...used, k]; setUsed(all); setHere(0); setBad(null); sound.step(Math.min(at, 9)); try { navigator.vibrate?.(8); } catch {}
    requestAnimationFrame(() => { const to = box.current?.querySelector<HTMLElement>(`[data-slot="${at}"]`); if (!from || !to?.animate || matchMedia("(prefers-reduced-motion: reduce)").matches) return; const r = to.getBoundingClientRect(); to.animate([{ transform: `translate(${from.left - r.left + (from.width - r.width) / 2}px, ${from.top - r.top}px) scale(1.15)` }, { transform: "none" }], { duration: 260, easing: "cubic-bezier(.3, 1.3, .5, 1)" }); });
    if (all.length === word.length) done(miss === 0);
  };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("a")) return;
      if (over) { if (e.key === "Enter") { e.preventDefault(); next(); } return; }
      if (e.key === " ") { e.preventDefault(); return say(); }
      if (/^[a-z]$/i.test(e.key)) { const c = e.key.toLowerCase(), k = tiles.findIndex((t, n) => t.c === c && !used.includes(n)); if (k >= 0) tap(k); else { setMiss(miss + 1); sound.bad(); } }
    };
    addEventListener("keydown", h); return () => removeEventListener("keydown", h);
  });
  // after two wrong tries the right letter gives itself away
  const show = here >= 2 && !over ? tiles.findIndex((t, n) => t.c === word[used.length] && !used.includes(n)) : -1;
  return (
    <>
      <main className="pbody spell" ref={box}>
        <button type="button" className={`ear ${on ? "on" : used.length ? "" : "call"}`} onClick={say} aria-label="اسمع الكلمة"><i /><i /><Icon name="sound" size={52} /></button>
        <p className={`tip-line ${hint || over ? "in" : ""}`} dir="auto">{hint || over ? <><b>{w.s}</b>{w.ar ? <span><Meaning w={w} /></span> : null}</> : null}</p>
        <div className={`slots ${over ? "won" : ""}`} dir="ltr" aria-label={over ? w.w : `${word.length} أحرف`}>{[...word].map((_, k) => <span key={k} data-slot={k} className={k < used.length ? "has" : k === used.length ? "next" : ""} style={{ "--k": k } as React.CSSProperties}>{k < used.length ? word[k] : ""}</span>)}</div>
        <div className="letters" dir="ltr">{tiles.map((t, k) => <button key={k} type="button" data-tile={k} disabled={used.includes(k)} className={`${bad?.[0] === k ? "miss" : ""} ${show === k ? "show" : ""}`} style={{ "--k": k } as React.CSSProperties} onClick={() => tap(k)}>{t.c}</button>)}</div>
      </main>
      <footer className={`sheet ${over ? "good" : ""}`}><div>{over ? <button className="btn c-green" onClick={next}>متابعة</button> : <button className="btn ghost" disabled={hint} onClick={() => setHint(true)}><Icon name="bulb" size={22} />المعنى</button>}</div></footer>
    </>
  );
}

function End({ list, marks, ok, back, again }: { list: Word[]; marks: boolean[]; ok: number; back: string; again: () => void }) {
  useEffect(() => { sound.done(); if (ok * 2 >= list.length) confetti(); }, [ok, list.length]);
  return (
    <div className="page c-orange">
      <div className="score"><b className="bump" dir="ltr">{ok} / {list.length}</b><p>كتبتها من أول مرة</p></div>
      <div className="row" style={{ justifyContent: "center" }}><button className="btn c-orange" onClick={again}>عشر كلمات أخرى</button><Link className="btn ghost" href={back}>تم</Link></div>
      <ul className="words plain">{list.map((w, k) => <li key={w.id}><b>{w.w}</b><span>{w.s}</span><i className={marks[k] ? "up" : "low"} role="img" aria-label={marks[k] ? "صحيحة" : "احتاجت محاولات"} /></li>)}</ul>
    </div>
  );
}
