"use client";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { rateWord as rate } from "@/lib/api";
import { sound } from "@/lib/sound";
import { stop } from "@/lib/voice";
import type { Word } from "@/lib/types";
import { confetti, Icon } from "./bits";
import Flame from "./Flame";

const ROWS = 5, SECONDS = 60;
const shuffle = <T,>(a: T[]) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
const parts = (w: Word) => `${w.w},${w.s}`.toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
/** words that share a synonym, directly or through another entry, get one family number: two of a family are never on the board together, so every tile has one partner only */
function families(all: Word[]) {
  const up = new Map<string, string>(), top = (x: string): string => { const p = up.get(x) ?? x; if (p === x) return x; const t = top(p); up.set(x, t); return t; };
  for (const w of all) { const [a, ...rest] = parts(w); for (const b of rest) up.set(top(b), top(a)); }
  return (w: Word) => top(parts(w)[0]);
}
type Tile = { w: Word; hit: boolean } | null;

export default function Match({ all, back }: { all: Word[]; back: string }) {
  const [game, setGame] = useState(0);
  return <Round key={game} all={all} back={back} again={() => setGame(game + 1)} />;
}

function Round({ all, back, again }: { all: Word[]; back: string; again: () => void }) {
  const family = useMemo(() => families(all), [all]);
  const deck = useRef<Word[]>([]);
  const draw = (n: number, on: Word[]) => {
    const used = new Set(on.map(family)), out: Word[] = [];
    if (deck.current.length < 40) deck.current = [...deck.current, ...shuffle(all).filter((w) => !deck.current.includes(w))];
    for (let i = 0; i < deck.current.length && out.length < n; i++) { const w = deck.current[i], f = family(w); if (used.has(f)) continue; used.add(f); out.push(w); }
    deck.current = deck.current.filter((w) => !out.includes(w)); return out;
  };
  const [[left, right], setBoard] = useState<[Tile[], Tile[]]>(() => { const ws = draw(ROWS, []); const t = (w: Word) => ({ w, hit: false }); return [ws.map(t), shuffle(ws).map(t)]; });
  const [a, setA] = useState<string | null>(null), [b, setB] = useState<string | null>(null), [bad, setBad] = useState<[string, string, number] | null>(null);
  const [n, setN] = useState(0), [run, setRun] = useState(0), [ends, setEnds] = useState(0), [now, setNow] = useState(0), [best, setBest] = useState(0), [fresh, setFresh] = useState(false);
  const pace = useRef<number[]>([]), ghost = useRef<number[]>([]);
  const missed = useRef(new Map<string, Word>()), timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const secs = ends ? Math.max(0, Math.ceil((ends - now) / 1000)) : SECONDS, over = ends > 0 && now >= ends;
  useEffect(() => { stop(); const list = timers.current; try { setBest(Number(localStorage.getItem("step-match")) || 0); const g = JSON.parse(localStorage.getItem("step-ghost") ?? "[]"); if (Array.isArray(g)) ghost.current = g.map(Number); } catch {} return () => list.forEach(clearTimeout); }, []);
  useEffect(() => { if (!ends || over) return; const t = setInterval(() => setNow(performance.now()), 200); return () => clearInterval(t); }, [ends, over]);
  useEffect(() => { if (!over || n <= best) { if (over && n) sound.done(); return; } setFresh(true); setBest(n); try { localStorage.setItem("step-match", String(n)); localStorage.setItem("step-ghost", JSON.stringify(pace.current)); } catch {} confetti(); sound.done(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [over]);

  const tap = (side: 0 | 1, w: Word) => {
    if (over) return;
    if (!ends) { const t = performance.now(); setNow(t); setEnds(t + SECONDS * 1000); }
    const x = side ? a : w.id, y = side ? w.id : b;
    if (!x || !y) { if (side) setB(b === w.id ? null : w.id); else setA(a === w.id ? null : w.id); return; }
    setA(null); setB(null);
    const word = left.find((t) => t?.w.id === x)!.w;
    if (x !== y) { setRun(0); sound.bad(); try { navigator.vibrate?.([18, 50, 18]); } catch {} setBad([x, y, performance.now()]); if (!missed.current.has(x)) { missed.current.set(x, word); rate(word, false); } return; }
    setBad(null); pace.current.push(Math.round((performance.now() - (ends ? ends - SECONDS * 1000 : performance.now())) / 100) / 10); setN(n + 1); setRun(run + 1); sound.good(run + 1); try { navigator.vibrate?.(12); } catch {}
    if (!missed.current.has(x)) rate(word, true);
    setBoard(([l, r]) => { const h = (t: Tile) => (t?.w.id === x ? { ...t, hit: true } : t); return [l.map(h), r.map(h)]; });
    // two pairs leave before two new ones come, so a new tile never points at its partner
    timers.current.push(setTimeout(() => setBoard(([l, r]) => {
      const off = (t: Tile) => (t?.w.id === x ? null : t), L = l.map(off), Q = r.map(off);
      if (L.filter((t) => !t).length < 2) return [L, Q];
      const ws = draw(L.filter((t) => !t).length, L.flatMap((t) => (t ? [t.w] : []))), other = shuffle(ws); let i = 0, j = 0;
      return [L.map((t) => t ?? (ws[i] ? { w: ws[i++], hit: false } : null)), Q.map((t) => t ?? (other[j] ? { w: other[j++], hit: false } : null))];
    }), 330));
  };

  if (over) return (
    <div className="page c-violet">
      <div className="score"><b className="bump">{n}</b><p>{n === 1 ? "زوج في دقيقة" : n === 2 ? "زوجان في دقيقة" : n <= 10 && n ? "أزواج في دقيقة" : "زوجًا في دقيقة"}</p>{fresh && n ? <span className="chip often">أفضل نتيجة لك</span> : <span className="chip">أفضل نتيجة: {best}</span>}</div>
      <div className="row" style={{ justifyContent: "center" }}><button className="btn c-violet" onClick={again}>العب مرة أخرى</button><Link className="btn ghost" href={back}>تم</Link></div>
      {missed.current.size ? <ul className="words plain">{[...missed.current.values()].map((w) => <li key={w.id}><b>{w.w}</b><span>{w.s}</span></li>)}</ul> : null}
    </div>
  );
  // your best round runs beside you, pair for pair
  const spent = ends ? (now - (ends - SECONDS * 1000)) / 1000 : 0, rival = ghost.current.filter((t) => t <= spent).length, far = Math.max(ghost.current.length, n, 1);
  const col = (tiles: Tile[], side: 0 | 1) => <div className="col">{tiles.map((t, i) => t ? (
    <button key={t.w.id} type="button" disabled={t.hit} aria-pressed={(side ? b : a) === t.w.id} className={`pair ${(side ? t.w.s : t.w.w).length > 26 ? "long" : ""} ${t.hit ? "hit" : bad?.[side] === t.w.id ? "miss" : ""}`} onClick={() => tap(side, t.w)}><span>{side ? t.w.s : t.w.w}</span></button>
  ) : <span key={`x${i}`} className="pair gone" />)}</div>;
  return (
    <div className="player c-violet">
      <header className="ptop"><Link className="icon-btn" href={back} aria-label="خروج"><Icon name="close" /></Link>
        <div className={`track fuse ${secs <= 10 ? "late" : ""}`}><i style={ends ? { animation: `burn ${SECONDS}s linear both` } : undefined} /></div>
        <span className="count" role="timer" aria-label={`باقي ${secs} ثانية`}>{secs}</span></header>
      <main className="pbody board-page">
        <div className="tally" aria-live="polite">{run >= 3 ? <Flame lit /> : null}<b key={n} className={n ? "bump" : ""}>{n}</b></div>
        {ghost.current.length ? <div className="race" dir="ltr" aria-hidden="true"><span className={n > rival ? "me lead" : "me"} style={{ left: `${(n / far) * 100}%` }} /><svg viewBox="0 0 24 26" style={{ left: `${(rival / far) * 100}%` }}><path d="M3 24V11a9 9 0 0 1 18 0v13l-3-3-3 3-3-3-3 3-3-3z" /><circle cx="9" cy="11" r="1.8" /><circle cx="15" cy="11" r="1.8" /></svg></div> : null}
        <div className="board" dir="ltr">{col(left, 0)}{col(right, 1)}</div>
        {!ends ? <p className="hint">اختر الكلمة ومرادفها، الوقت يبدأ مع أول لمسة</p> : null}
      </main>
    </div>
  );
}
