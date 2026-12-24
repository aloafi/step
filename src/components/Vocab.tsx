"use client";
import Link from "next/link";
import { bloom } from "@/lib/bloom";
import { useEffect, useMemo, useRef, useState } from "react";
import { hasOwn, knownWords, loadDaily, loadMine, loadWords as load, rateWord as rate, useLoad } from "@/lib/api";
import { SET, type Word } from "@/lib/types";
import { sound } from "@/lib/sound";
import { stop } from "@/lib/voice";
import { Ai, confetti, Failed, Icon, Loading, Meaning, Nothing, Rich, Stairs, Top } from "./bits";
import Match from "./Match";
import Spell from "./Spell";
import { Say } from "./Say";
import Track from "./Track";
import Wave from "./Wave";

export const line = (w: Word) => own(w) ? [{ key: `${w.id}.w`, text: w.w, ...(w.clip ? { clip: w.clip } : {}) }] : [{ key: `${w.id}.w`, text: w.w, clip: `${w.id}.w` }, { key: `${w.id}.s`, text: w.s, clip: `${w.id}.s` }];

const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
/** Fifteen words: first the ones due again (the better known, the longer the wait), then new ones. Up to five places are held for words just kept from a passage. */
const WAIT = [0, 1, 3, 7, 14, 30];
const own = (w: Word) => w.id.startsWith("my:");
const daily = (all: Word[]) => { const due = all.filter((w) => w.seen && (w.d ?? 0) >= Math.max(1, WAIT[w.lvl] ?? 30)).sort((a, b) => a.lvl - b.lvl || (b.d ?? 0) - (a.d ?? 0)); const fresh = all.filter((w) => !w.seen), kept = fresh.filter(own).slice(0, 5); return [...due.slice(0, 15 - kept.length), ...kept, ...fresh.filter((w) => !own(w))].slice(0, 15); };
/** kept from the passages and not yet learned: the weakest first, the ones seen longest ago before the others */
const LEARNED = 3, learning = (all: Word[]) => all.filter((w) => w.lvl < LEARNED).sort((a, b) => a.lvl - b.lvl || (b.d ?? 99) - (a.d ?? 99));
const hard = (w: Word) => w.x > 0 && w.lvl < 2;
const name = (n: number) => `Synonyms ${String(n).padStart(2, "0")}`;
export const words = (n: number) => (n === 1 ? "كلمة واحدة" : n === 2 ? "كلمتان" : n <= 10 ? `${n} كلمات` : `${n} كلمة`);

export function VocabHome() {
  const { data, failed, retry } = useLoad(load, [], knownWords()), kept = useLoad(loadMine).data?.filter((w) => w.lvl < LEARNED).length ?? 0;
  if (failed) return <Failed retry={retry} />;
  if (!data) return <Loading />;
  const sets = Array.from({ length: Math.ceil(data.length / SET) }, (_, i) => data.slice(i * SET, i * SET + SET)), h = data.filter(hard).length;
  return (
    <div className="page c-violet">
      <Top back="/" />
      <div className="head"><h1 dir="ltr">Synonyms</h1><p>{words(data.length)}</p></div>
      <nav className={`drills ${h && kept ? "six" : h || kept ? "five" : ""}`} aria-label="التدريب">
        <Link className="drill main" href="/vocab/today?mode=cards" onClick={bloom}><i className="t-cards" aria-hidden="true"><u /><u /></i><b>كلمات اليوم</b></Link>
        <Link className="drill" href="/vocab/spell" onClick={bloom}><i className="t-ear" aria-hidden="true"><u /><u /><u /><u /></i><b>اسمع واكتب</b></Link>
        <Link className="drill" href="/vocab/match" onClick={bloom}><i className="t-pair" aria-hidden="true"><u /><u /><u /><u /></i><b>المطابقة</b></Link>
        <Link className="drill" href="/vocab/random?mode=quiz" onClick={bloom}><i className="t-die" aria-hidden="true"><u /><u /><u /></i><b>عشوائي</b></Link>
        {h ? <Link className="drill" href="/vocab/hard?mode=cards" onClick={bloom} aria-label={`الكلمات الصعبة، ${h}`}><i className="t-hard" aria-hidden="true"><Icon name="flame" size={30} /></i><b>الصعبة {h}</b></Link> : null}
        {kept ? <Link className="drill" href="/vocab/mine?mode=cards" onClick={bloom} aria-label={`كلماتي من القطع، ${kept}`}><i className="t-mine" aria-hidden="true"><Icon name="book" size={30} /></i><b>كلماتي {kept}</b></Link> : null}
      </nav>
      <Link className="comb-card c-blue" href="/vocab/texts" onClick={bloom}><b>كلمات القطع</b><span className="ticker" aria-hidden="true">{["produce", "increase", "system", "develop", "produce"].map((x, i) => <i key={i}>{x}</i>)}</span></Link>
      <div className="models">
        {sets.map((s, i) => { const r = s.filter((w) => w.lvl > 0).length / s.length; return (
          <Link key={i} href={`/vocab/${i + 1}`} aria-label={`${name(i + 1)}، ${words(s.length)}`} className={`model ${r === 1 ? "done" : ""}`}><Wave value={r} /><span className="t"><b>{String(i + 1).padStart(2, "0")}</b><Stairs value={r} /></span><span className="n">{words(s.length)}</span></Link>
        ); })}
      </div>
    </div>
  );
}

export function VocabSet({ id, mode }: { id: string; mode: string }) {
  const mine = id === "mine", today = id === "today", { data, failed, retry } = useLoad(mine ? loadMine : today ? loadDaily : load, [id], mine || (today && hasOwn()) ? null : knownWords());
  const list = useMemo(() => {
    if (!data) return [];
    if (mine) return learning(data).slice(0, 20);
    if (today) return daily(data);
    if (id === "random") return shuffle(data).slice(0, 20);
    if (id === "hard") return shuffle(data.filter(hard)).slice(0, 40);
    const n = Number(id); return data.slice((n - 1) * SET, n * SET);
  }, [data, id, mine, today]);
  if (failed) return <Failed retry={retry} />;
  if (!data) return <Loading />;
  if (id === "spell") return <Spell all={data} back="/s/vocabulary" />;
  if (id === "match") return <Match all={data} back="/s/vocabulary" />;
  if (!list.length) return <Nothing icon={id === "today" ? "check" : "book"} tone="violet" title={id === "today" ? "راجعت كل كلماتك، ارجع غدًا" : mine ? "ما عندك كلمات محفوظة" : "لا توجد كلمات هنا"}>{mine ? <p>اضغط أي كلمة صعبة داخل القطعة وأضفها بعلامة +</p> : null}<Link className="btn" href="/s/vocabulary">رجوع</Link></Nothing>;
  const back = /^\d+$/.test(id) && mode ? `/vocab/${id}` : "/s/vocabulary";
  if (mode === "cards" || mine) return <Cards key={id} list={list} back={back} />;
  if (mode === "quiz") return <Quiz key={id} list={list} all={data} back={back} />;
  return (
    <div className="page c-violet">
      <Top back="/s/vocabulary" />
      <div className="head"><h1 dir="ltr">{name(Number(id))}</h1><p>{words(list.length)}</p></div>
      <div className="row"><Link className="btn c-violet" href={`/vocab/${id}?mode=cards`}>بطاقات</Link><Link className="btn ghost" href={`/vocab/${id}?mode=quiz`}>اختيار من متعدد</Link></div>
      <ul className="words">{list.map((w) => <li key={w.id}><Say id={`v:${w.id}`} pieces={line(w)} /><b data-say={`${w.id}.w`}><Rich text={w.w} words /></b><span data-say={`${w.id}.s`}><Rich text={w.s} words /></span>{w.ar ? <small dir="rtl"><Meaning w={w} mark={false} /></small> : null}<i className={w.lvl > 0 ? "up" : w.x ? "low" : ""} role="img" aria-label={w.lvl > 0 ? "محفوظة" : w.x ? "صعبة" : "جديدة"} /></li>)}</ul>
      {list.some((w) => w.ai) ? <p className="note">بعض المعاني مترجمة بالذكاء الاصطناعي</p> : null}
    </div>
  );
}

function Frame({ i, n, back, children, foot, run = 0, out = 0 }: { run?: number; out?: number; i: number; n: number; back: string; children: React.ReactNode; foot: React.ReactNode }) {
  useEffect(() => stop, [i]);
  return (
    <div className="player c-violet">
      <header className="ptop"><Link className="icon-btn" href={back} aria-label="خروج"><Icon name="close" /></Link><Track done={i} of={n} run={run} out={out} /><span className="count">{Math.min(i + 1, n)} / {n}</span></header>
      <main className="pbody">{children}</main>
      {foot}
    </div>
  );
}
function Done({ ok, n, back }: { ok: number; n: number; back: string }) {
  useEffect(() => { if (ok / n >= 0.5) { confetti(); sound.done(); } }, [ok, n]);
  return <div className="page"><div className="score c-violet"><Stairs value={ok / n} /><b>{ok} / {n}</b></div><div className="row" style={{ justifyContent: "center" }}><Link className="btn c-violet" href={back}>تم</Link><button className="btn ghost" onClick={() => location.reload()}>أعد المحاولة</button></div></div>;
}

/** the word at work in a sentence of the passages */
function Example({ word, text }: { word: string; text: string }) {
  // the word as it stands there, whatever its ending
  const k = word.trim().toLowerCase(), t = text.toLowerCase(), at = t.includes(k) ? t.indexOf(k) : t.indexOf(k.slice(0, -1)); let end = at + k.length - (t.includes(k) ? 0 : 1); while (/[a-z]/i.test(text[end] ?? "")) end++;
  return <small className="used" lang="en" dir="ltr">{at < 0 ? text : <>{text.slice(0, at)}<mark>{text.slice(at, end)}</mark>{text.slice(end)}</>}</small>;
}

type Mark = (w: Word, good: boolean) => void;
export function Cards({ list, back, mark = rate }: { list: Word[]; back: string; /** where the answer is kept */ mark?: Mark }) {
  const [i, setI] = useState(0), [on, setOn] = useState(false), [ok, setOk] = useState(0);
  const w = list[i];
  const go = (good: boolean) => { mark(w, good); if (good) setOk(ok + 1); setOn(false); setI(i + 1); };
  // the card follows the finger: right means known, left means hard
  const card = useRef<HTMLDivElement>(null), grab = useRef<{ x: number; id: number } | null>(null), moved = useRef(false), leaving = useRef(false);
  const lean = (dx: number, how = "none") => { const c = card.current; if (!c) return; c.style.transition = how; c.style.transform = dx ? `translateX(${dx}px) rotate(${dx / 22}deg)` : ""; c.style.setProperty("--yes", String(Math.max(0, Math.min(1, dx / 110)))); c.style.setProperty("--no", String(Math.max(0, Math.min(1, -dx / 110)))); };
  const leave = (good: boolean) => { if (leaving.current) return; leaving.current = true; stop(); lean((good ? 1 : -1) * Math.max(420, innerWidth * 0.7), "transform .22s ease-in"); setTimeout(() => { leaving.current = false; go(good); }, 200); };
  // the line that explains the swipe goes away once it was done
  const [taught, setTaught] = useState(true);
  useEffect(() => { try { setTaught(!!localStorage.getItem("step-swipe")); } catch {} }, []);
  const drop = (dx: number) => { grab.current = null; if (Math.abs(dx) > 90) { try { localStorage.setItem("step-swipe", "1"); } catch {} setTaught(true); leave(dx > 0); } else lean(0, "transform .3s cubic-bezier(.3, 1.5, .5, 1)"); };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!w || (e.target as HTMLElement).closest(".say, a, .sheet button")) return;
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); setOn((x) => !x); } else if (e.key === "ArrowRight") leave(true); else if (e.key === "ArrowLeft") leave(false);
    };
    addEventListener("keydown", h); return () => removeEventListener("keydown", h);
  });
  if (!w) return <Done ok={ok} n={list.length} back={back} />;
  return (
    <Frame i={i} n={list.length} back={back} foot={
      <footer className="sheet"><div>{on ? <><button className="btn c-green half" onClick={() => leave(true)}>أعرفها</button><button className="btn ghost half" onClick={() => leave(false)}>صعبة</button></> : <button className="btn" onClick={() => setOn(true)}>اقلب البطاقة</button>}</div></footer>}>
      <h1 className="sr" lang="en">{w.w}</h1>
      <div className={`pack left-${Math.min(2, list.length - i - 1)}`}>
      <div key={w.id} ref={card} className="swipe"
        onPointerDown={(e) => { if (e.button) return; grab.current = { x: e.clientX, id: e.pointerId }; moved.current = false; }}
        onPointerMove={(e) => { const g = grab.current; if (!g || leaving.current) return; const dx = e.clientX - g.x; if (!moved.current && Math.abs(dx) > 8) { moved.current = true; card.current?.setPointerCapture(g.id); } if (moved.current) lean(dx); }}
        onPointerUp={(e) => { if (grab.current) drop(e.clientX - grab.current.x); }} onPointerCancel={() => drop(0)}>
      <button className={`flip ${on ? "on" : ""}`} onClick={() => { if (moved.current) { moved.current = false; return; } setOn(!on); }} aria-label={on ? `${w.s}` : `${w.w}، اقلب البطاقة`}>
        <span><span className="face"><b data-say={`${w.id}.w`}><Rich text={w.w} words /></b></span><span className="face back" aria-hidden={!on}><b data-say={`${w.id}.s`}><Rich text={w.s} words /></b>{w.ar ? <em><Meaning w={w} /></em> : null}{w.ai && !w.ar ? <Ai /> : null}{w.ex ? <Example word={w.w} text={w.ex} /> : null}</span></span>
      </button>
      <span className="tag yes" aria-hidden="true">أعرفها</span><span className="tag no" aria-hidden="true">صعبة</span>
      </div>
      </div>
      {taught ? null : <p className="hint">اسحب البطاقة: يمين أعرفها، يسار صعبة</p>}
      <div className="say-row mid"><Say id={`c:${w.id}`} pieces={on ? line(w) : line(w).slice(0, 1)} label="استمع" bar /></div>
    </Frame>
  );
}

/** the separate meanings; an Arabic one also counts by its first word, so «يؤثر على» and «يؤثر» are the same */
const key = (s: string) => s.toLowerCase().split(/\s*[,\u060c]\s*/).flatMap((x) => { const t = x.trim(); return /[\u0621-\u064a]/.test(t) && t.includes(" ") ? [t, t.split(" ")[0]] : [t]; });
export function Quiz({ list, all, back, mark = rate, kin }: { list: Word[]; all: Word[]; back: string; mark?: Mark; /** two words too close to stand against each other */ kin?: (a: string, b: string) => boolean }) {
  const [i, setI] = useState(0), [pick, setPick] = useState(""), [shown, show] = useState(false), [ok, setOk] = useState(0), [run, setRun] = useState(0), [out, setOut] = useState(0);
  const w = list[i];
  // wrong choices are other entries of the same source list, never words tied to this one
  const opts = useMemo(() => {
    if (!w) return [];
    const ties = new Set([...key(w.w), ...key(w.s)]);
    for (const x of all) if ([...key(x.w), ...key(x.s)].some((t) => ties.has(t))) for (const t of [...key(x.w), ...key(x.s)]) ties.add(t);
    const out: string[] = [];
    for (const x of shuffle(all)) { if (out.length === 3) break; if (!key(x.s).some((t) => ties.has(t)) && !out.includes(x.s) && !kin?.(w.w, x.w)) out.push(x.s); }
    return shuffle([w.s, ...out]);
  }, [w, all, kin]);
  const picked = useRef(0);
  const check = () => { if (!pick) return; show(true); const good = pick === w.s; mark(w, good); if (good) { setOk(ok + 1); setRun(run + 1); sound.good(run + 1); } else { if (run >= 3) setOut(out + 1); setRun(0); sound.bad(); } };
  const next = () => { show(false); setPick(""); setI(i + 1); };
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const k = e.code.startsWith("Digit") ? Number(e.code[5]) - 1 : /^Key[A-D]$/.test(e.code) ? "ABCD".indexOf(e.code[3]) : -1;
      if (k >= 0 && opts[k] && !shown) setPick(opts[k]); else if (e.key === "Enter" && !(e.target as HTMLElement).closest("a,.sheet button")) { e.preventDefault(); if (shown) next(); else check(); }
    };
    addEventListener("keydown", h); return () => removeEventListener("keydown", h);
  });
  if (!w) return <Done ok={ok} n={list.length} back={back} />;
  const good = pick === w.s;
  return (
    <Frame run={run} out={out} i={i} n={list.length} back={back} foot={
      <footer className={`sheet ${shown ? (good ? "good" : "bad") : ""}`} aria-live="polite"><div>
        {shown ? <div className="msg"><strong><Icon name={good ? "check" : "cross"} />{good ? "صحيح" : "الإجابة الصحيحة"}</strong><p>{good ? <Meaning w={w} /> : <><bdi>{w.s}</bdi>{w.ar ? <>، <Meaning w={w} /></> : null}</>}</p></div> : null}
        {shown ? <button className={`btn ${good ? "c-green" : "c-red"}`} onClick={next}>متابعة</button> : <button className="btn" disabled={!pick} onClick={check}>تحقّق</button>}
      </div></footer>}>
      <h1 className="qtext" dir="ltr" style={{ fontSize: 34, display: "flex", alignItems: "center", gap: 12 }}><span data-say={`${w.id}.w`}><Rich text={w.w} words /></span><Say id={`z:${w.id}`} pieces={line(w).slice(0, 1)} /></h1>
      <div className="opts" role="radiogroup" aria-label="المرادف">
        {opts.map((o, k) => <button key={o} type="button" role="radio" aria-checked={pick === o} disabled={shown} onClick={() => { if (pick === o) { if (Date.now() - picked.current > 350) check(); return; } picked.current = Date.now(); setPick(o); }} className={`opt ${shown && o === w.s ? "right" : shown && o === pick ? "wrong" : ""}`}><kbd>{"ABCD"[k]}</kbd><span dir="auto">{o}</span></button>)}
      </div>
    </Frame>
  );
}
