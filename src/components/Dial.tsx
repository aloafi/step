"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { RATES, setRate } from "@/lib/voice";
import { sound } from "@/lib/sound";
import { Icon } from "./bits";

const BOX = 52;
/** two buttons can be on one page (passage and question); only one of them shows the pull */
let showing = false;
const used = () => { try { return !!localStorage.getItem("step-dial"); } catch { return true; } };

/** One square button. A tap listens; pulling it to the right opens a rail of speeds and the button rides along it. The first visits show the pull by themselves until it is tried once. */
export default function Dial({ on, waiting, rate, label, onTap, onPick }: { on: boolean; waiting: boolean; rate: number; label: string; onTap: () => void; onPick: () => void }) {
  const box = useRef<HTMLSpanElement>(null), grab = useRef<{ x: number; id: number; was: number; open: boolean; at: number } | null>(null), pulled = useRef(false), stopDemo = useRef<() => void>(() => {});
  const [open, setOpen] = useState(false), [at, setAt] = useState(-1), [demo, setDemo] = useState(false);
  const gap = useRef(44);

  /** the space to the right decides how far apart the speeds stand */
  const measure = () => { const r = box.current!.getBoundingClientRect(); gap.current = Math.max(24, Math.min(46, (document.documentElement.clientWidth - r.left - 14 - BOX) / RATES.length)); box.current!.style.setProperty("--gap", `${gap.current}px`); };
  const slide = (x: number) => { const g = gap.current, far = Math.max(0, Math.min(g * RATES.length, x)); box.current?.style.setProperty("--x", `${far}px`); const k = Math.min(RATES.length - 1, Math.round(far / g) - 1); setAt(k); return k; };
  const shut = useCallback(() => { setOpen(false); setAt(-1); box.current?.style.setProperty("--x", "0px"); }, []);

  // ---- shown by itself at first
  useEffect(() => {
    let n = 0; try { n = Number(localStorage.getItem("step-dial-seen") ?? 0); } catch {}
    if (used() || n >= 4 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let id = 0, off = false, mine = false; const done = () => { if (mine) showing = mine = false; }; const start = setTimeout(() => {
      if (off || showing || grab.current || !box.current?.getClientRects().length) return; showing = mine = true;
      try { localStorage.setItem("step-dial-seen", String(n + 1)); } catch {}
      measure(); setDemo(true);
      const g = gap.current, one = RATES.indexOf(1) + 1, path: [number, number][] = [[0, 0], [420, 0], [1250, g * (one + 1)], [1700, g * (one + 1)], [2350, g * RATES.length], [2750, g * RATES.length], [3500, g * one], [3900, g * one], [4400, 0]];
      const t0 = performance.now(); let shown = false;
      const step = (now: number) => {
        const t = Math.max(0, now - t0), k = path.findIndex(([s]) => s > t); if (off) return;
        if (k < 0) { shut(); setDemo(false); done(); return; }
        if (t > 420 && !shown) { shown = true; setOpen(true); }
        const [a, xa] = path[k - 1], [b, xb] = path[k], p = (t - a) / (b - a), e = p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2; if (shown) slide(xa + (xb - xa) * e);
        id = requestAnimationFrame(step);
      };
      id = requestAnimationFrame(step);
    }, 1100);
    stopDemo.current = () => { if (off) return; off = true; done(); clearTimeout(start); cancelAnimationFrame(id); setDemo(false); shut(); };
    return () => stopDemo.current();
  }, [shut]);

  const down = (e: React.PointerEvent) => { if (e.button) return; stopDemo.current(); measure(); pulled.current = false; grab.current = { x: e.clientX, id: e.pointerId, was: rate, open: false, at: -1 }; };
  const move = (e: React.PointerEvent<HTMLButtonElement>) => {
    const g = grab.current; if (!g || g.id !== e.pointerId) return; const x = e.clientX - g.x;
    if (!g.open) { if (x < 7) return; g.open = true; pulled.current = true; try { e.currentTarget.setPointerCapture(e.pointerId); } catch {} setOpen(true); }
    const k = slide(x); if (k === g.at) return; g.at = k; setRate(k < 0 ? g.was : RATES[k]); try { navigator.vibrate?.(7); } catch {} if (!on) sound.step(Math.max(0, k) * 2);
  };
  const up = (e: React.PointerEvent, cancel = false) => {
    const g = grab.current; if (!g || g.id !== e.pointerId) return; grab.current = null; if (!g.open) return;
    shut(); if (cancel || g.at < 0) { setRate(g.was); return; }
    try { localStorage.setItem("step-dial", "1"); } catch {} if (!on) onPick();
  };
  const keys = (e: React.KeyboardEvent) => { const by = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0; if (!by) return; e.preventDefault(); e.stopPropagation(); setRate(RATES[Math.max(0, Math.min(RATES.length - 1, RATES.indexOf(rate) + by))]); };

  const now = demo ? (at < 0 ? 1 : RATES[at]) : rate;
  return (
    <span ref={box} dir="ltr" className={`dial ${open ? "open" : ""} ${on ? "on" : ""} ${demo ? "demo" : ""}`}>
      <span className="rail" aria-hidden="true">{RATES.map((r, i) => <i key={r} className={i === at ? "now" : i < at ? "past" : ""} style={{ "--i": i } as React.CSSProperties}>{r}</i>)}</span>
      <button type="button" className="knob" aria-pressed={on} aria-busy={on && waiting} aria-label={`${on ? "إيقاف القراءة" : label}، السرعة ${rate}. اسحب لليمين لتغييرها`}
        onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => up(e, true)} onKeyDown={keys} onContextMenu={(e) => e.preventDefault()}
        onClick={(e) => { e.stopPropagation(); if (pulled.current) { pulled.current = false; return; } onTap(); }}>
        {on && !open ? <span className="eq" aria-hidden="true"><u /><u /><u /></span> : <Icon name="sound" size={26} />}
        {!open && rate !== 1 ? <small aria-hidden="true">{rate}×</small> : null}
        {open ? <output key={now} aria-hidden="true">{now}×</output> : null}
        {demo ? <svg className="hand" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V5.5a1.7 1.7 0 0 1 3.4 0V10l5 1.1c1.3.3 2.1 1.4 2 2.700l-.4 4.200A4.3 4.3 0 0 1 14.7 22h-2.300c-1.3 0-2.5-.6-3.3-1.600L5.3 15.400c-.6-.8-.5-1.8.2-2.4.7-.6 1.7-.5 2.3.1L9 14.300z" /></svg> : null}
      </button>
    </span>
  );
}
