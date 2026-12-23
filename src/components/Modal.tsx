"use client";
import { useCallback, useEffect, useRef } from "react";
import { createPortal } from "react-dom";

const STOPS = 'a[href], button:not(:disabled), input:not([tabindex="-1"]):not(:disabled), textarea, select';
type Props = {
  label: string; close: () => void; children: React.ReactNode; className?: string;
  /** colour of the buttons inside */ tone?: string;
  /** makes the dialog a form */ onSubmit?: () => void;
  /** Escape goes one step back inside the dialog; true means it was used */ back?: () => boolean;
  /** cannot be closed from outside */ locked?: boolean;
};
/** Every dialog of the site. Escape, a tap outside or a pull on the grip closes it; the keyboard stays inside, the page behind stands still, and the focus goes back to where it was. */
export default function Modal({ label, close, children, className = "", tone, onSubmit, back, locked = false }: Props) {
  const box = useRef<HTMLElement | null>(null), leaving = useRef(0), pull = useRef<{ y: number; id: number } | null>(null), now = useRef({ close, locked }); now.current = { close, locked };
  const leave = useCallback(() => {
    if (now.current.locked || leaving.current) return;
    if (!box.current || matchMedia("(prefers-reduced-motion: reduce)").matches) return now.current.close();
    box.current.parentElement!.classList.add("off"); leaving.current = window.setTimeout(() => { leaving.current = 0; now.current.close(); }, 160);
  }, []);
  useEffect(() => {
    const el = box.current!, was = document.activeElement as HTMLElement | null, root = document.documentElement, still = matchMedia("(pointer: coarse)").matches;
    if (!el.contains(was)) el.focus({ preventScroll: true });
    if (still) root.style.overflow = "hidden";
    return () => { clearTimeout(leaving.current); if (still) root.style.overflow = ""; if (was?.isConnected && was !== document.body) was.focus({ preventScroll: true }); };
  }, []);
  const keys = (e: React.KeyboardEvent) => {
    e.stopPropagation();
    if (e.key === "Escape") { e.preventDefault(); if (!back?.()) leave(); return; }
    if (e.key !== "Tab") return;
    const all = [...box.current!.querySelectorAll<HTMLElement>(STOPS)].filter((x) => x.getClientRects().length), first = all[0], last = all[all.length - 1], at = document.activeElement;
    if (!first) return e.preventDefault();
    if (e.shiftKey && (at === first || at === box.current)) { e.preventDefault(); last.focus(); } else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus(); }
  };
  const drag = (dy: number, how: string) => { box.current!.style.transition = how; box.current!.style.transform = dy ? `translateY(${dy}px)` : ""; };
  const drop = (dy: number) => { pull.current = null; if (dy > 80) { drag(innerHeight, "transform .22s ease-in"); leave(); } else drag(0, "transform .25s cubic-bezier(.3, 1.5, .5, 1)"); };
  const inside = (
    <>
      {locked ? null : <i className="grip" aria-hidden="true" onPointerDown={(e) => { pull.current = { y: e.clientY, id: e.pointerId }; e.currentTarget.setPointerCapture(e.pointerId); }}
        onPointerMove={(e) => { if (pull.current) drag(Math.max(0, e.clientY - pull.current.y), "none"); }} onPointerUp={(e) => { if (pull.current) drop(e.clientY - pull.current.y); }} onPointerCancel={() => drop(0)} />}
      {children}
    </>
  );
  const props = { role: "dialog", "aria-modal": true, "aria-label": label, className, tabIndex: -1 } as const;
  return createPortal(
    <div className={`modal ${tone ? `c-${tone}` : ""}`} dir="rtl" onClick={(e) => { if (e.target === e.currentTarget) leave(); }} onKeyDown={keys}>
      {onSubmit ? <form {...props} ref={(x) => void (box.current = x)} onSubmit={(e) => { e.preventDefault(); onSubmit(); }}>{inside}</form> : <div {...props} ref={(x) => void (box.current = x)}>{inside}</div>}
    </div>, document.body);
}
