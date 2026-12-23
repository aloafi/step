"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { knownWords, loadWords, rateWord } from "@/lib/api";
import type { Word } from "@/lib/types";
import { sound } from "@/lib/sound";
import { useVoice } from "@/lib/voice";
import { Icon, Meaning } from "./bits";
import { Say } from "./Say";

// Too common to mark, or read in the passages in another sense than the list gives ("complete the process" is not "comprehensive"). Every covered word was read in its places in the passages.
const SKIP = new Set("but also so enough head paper marked individual abandoned acidic assure breaking complete compound concentrated concluded cure desirable device dramatic exposed extinction function greedy gross introduces liability major principle reports risk suffer suffered synthetic".split(" "));
const bare = (t: string) => t.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, "");

/** Words of the Synonyms lists, found inside a passage: a dotted line under the word, and its synonym when it is tapped. The source's own pairs, nothing is guessed. */
export default function Known({ box, hold }: { box: React.RefObject<HTMLElement | null>; /** words of the question on screen stay closed until it is answered */ hold: string }) {
  const [all, setAll] = useState<Word[] | null>(knownWords()), [open, setOpen] = useState<{ w: Word; x: number; y: number; below: boolean } | null>(null), [kept, setKept] = useState<string[]>([]);
  const reading = !!useVoice().group;
  useEffect(() => { if (all) return; const t = setTimeout(() => void loadWords().then(setAll, () => {}), 600); return () => clearTimeout(t); }, [all]);
  useEffect(() => {
    const root = box.current; if (!all || !root) return;
    const list = new Map<string, Word>(); for (const w of all) { const k = w.w.trim().toLowerCase(); if (/^[a-z][a-z-]+$/.test(k) && !SKIP.has(k) && !list.has(k)) list.set(k, w); }
    const held = new Set(hold.toLowerCase().match(/[a-z-]+/g) ?? []), marked: HTMLElement[] = [], met = new Set<string>();
    for (const el of root.querySelectorAll<HTMLElement>("p .w")) {
      const k = bare(el.textContent ?? ""); if (!list.has(k) || held.has(k) || met.has(k)) continue;
      met.add(k); el.classList.add("kn"); el.tabIndex = 0; el.setAttribute("role", "button"); marked.push(el);
    }
    const show = (el: HTMLElement) => {
      const w = list.get(bare(el.textContent ?? "")); if (!w) return;
      const r = el.getBoundingClientRect(), below = r.top < 170;
      setOpen({ w, x: Math.min(innerWidth - 148, Math.max(148, r.left + r.width / 2)), y: below ? r.bottom + 12 : r.top - 10, below });
    };
    const tap = (e: Event) => { const el = (e.target as HTMLElement).closest<HTMLElement>(".kn"); if (!el || (e instanceof KeyboardEvent && e.key !== "Enter" && e.key !== " ")) return; e.preventDefault(); e.stopPropagation(); show(el); };
    root.addEventListener("click", tap); root.addEventListener("keydown", tap);
    return () => { root.removeEventListener("click", tap); root.removeEventListener("keydown", tap); for (const el of marked) { el.classList.remove("kn"); el.removeAttribute("tabindex"); el.removeAttribute("role"); } setOpen(null); };
  }, [all, box, hold, reading]);
  // a tap anywhere else, a scroll or Escape closes it
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target instanceof Element && e.target.closest(".syn"))) setOpen(null); };
    const t = setTimeout(() => addEventListener("pointerdown", off), 0);
    addEventListener("scroll", off, { capture: true, passive: true }); addEventListener("keydown", off);
    return () => { clearTimeout(t); removeEventListener("pointerdown", off); removeEventListener("scroll", off, { capture: true }); removeEventListener("keydown", off); };
  }, [open]);
  if (!open) return null;
  const { w } = open, has = kept.includes(w.id);
  return createPortal(
    <div key={w.id} className={`syn ${open.below ? "below" : ""}`} role="dialog" aria-label={`مرادف ${w.w}`} style={{ left: open.x, top: open.y }}>
      <Say id={`syn.${w.id}`} pieces={[{ key: `${w.id}.w`, text: w.w, clip: `${w.id}.w` }, { key: `${w.id}.s`, text: w.s, clip: `${w.id}.s` }]} />
      <span><b dir="ltr">{w.s}</b>{w.ar ? <small><Meaning w={w} /></small> : null}</span>
      <button type="button" className={has ? "in" : ""} disabled={has} aria-label={has ? "أُضيفت إلى كلماتك" : "أضفها إلى كلمات اليوم"} onClick={() => { rateWord(w, false); setKept((k) => [...k, w.id]); sound.good(1); }}><Icon name={has ? "check" : "plus"} size={20} /></button>
    </div>, document.body);
}
