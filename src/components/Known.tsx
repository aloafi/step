"use client";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { keepWord, knownWords, loadMine, loadWords, rateWord } from "@/lib/api";
import type { look } from "@/lib/gloss";
import type { Slip, slips } from "@/lib/misprint";
import type { Word } from "@/lib/types";
import { sound } from "@/lib/sound";
import { useVoice } from "@/lib/voice";
import { Ai, Icon, Meaning } from "./bits";
import { Say } from "./Say";

// Too common to mark, or read in the passages in another sense than the list gives ("complete the process" is not "comprehensive"). Every covered word was read in its places in the passages.
const SKIP = new Set("but also so enough head paper marked individual abandoned acidic assure breaking complete compound concentrated concluded cure desirable device dramatic exposed extinction function greedy gross introduces liability major principle reports risk suffer suffered synthetic".split(" "));
const bare = (t: string) => t.toLowerCase().replace(/^[^a-z]+|[^a-z]+$/g, "");

/** Words inside a passage open when they are tapped. Those of the Synonyms lists carry a dotted line and show the source's own synonym; the other hard ones show their Arabic meaning, written by AI and marked so. Both can be kept for later. */
export default function Known({ box, hold, used }: { box: React.RefObject<HTMLElement | null>; /** words of the question on screen stay closed until it is answered */ hold: string; /** a word was opened */ used?: () => void }) {
  const [all, setAll] = useState<Word[] | null>(knownWords()), [open, setOpen] = useState<{ w: Word; /** the source prints this word wrongly */ slip?: Slip; ex?: string; x: number; y: number; below: boolean } | null>(null), [kept, setKept] = useState<string[]>([]), [gloss, setGloss] = useState<{ look: typeof look; slips: typeof slips } | null>(null);
  const told = useRef(used); told.current = used;
  const reading = !!useVoice().group?.startsWith("p:"); // the passage itself, not the word in the bubble
  useEffect(() => { const t = setTimeout(() => void Promise.all([import("@/lib/gloss"), import("@/lib/misprint")]).then(([a, b]) => setGloss({ look: a.look, slips: b.slips }), () => {}), 500); void loadMine().then((l) => setKept((k) => [...k, ...l.map((w) => w.id)]), () => {}); return () => clearTimeout(t); }, []);
  useEffect(() => { if (all) return; const t = setTimeout(() => void loadWords().then(setAll, () => {}), 600); return () => clearTimeout(t); }, [all]);
  useEffect(() => {
    const root = box.current; if (!all || !root) return;
    const list = new Map<string, Word>(); for (const w of all) { const k = w.w.trim().toLowerCase(); if (/^[a-z][a-z-]+$/.test(k) && !SKIP.has(k) && !list.has(k)) list.set(k, w); }
    const held = new Set(hold.toLowerCase().match(/[a-z-]+/g) ?? []), marked: HTMLElement[] = [], met = new Set<string>();
    for (const el of root.querySelectorAll<HTMLElement>("p .w")) {
      const k = bare(el.textContent ?? ""); if (!list.has(k) || held.has(k) || met.has(k)) continue;
      met.add(k); el.classList.add("kn"); el.tabIndex = 0; el.setAttribute("role", "button"); marked.push(el);
    }
    // the words the source prints wrongly, found by the place where they stand
    const odd = new Map<HTMLElement, Slip>();
    if (gloss) for (const line of root.querySelectorAll<HTMLElement>("p [data-say]")) for (const slip of gloss.slips(line.textContent ?? "")) {
      const walk = document.createTreeWalker(line, NodeFilter.SHOW_TEXT); let at = 0, n = walk.nextNode() as Text | null;
      while (n && at + n.data.length <= slip.start) { at += n.data.length; n = walk.nextNode() as Text | null; }
      const el = n?.parentElement?.closest<HTMLElement>(".w"); if (!el || el.classList.contains("kn")) continue;
      odd.set(el, slip); el.classList.add("slip"); el.tabIndex = 0; el.setAttribute("role", "button"); marked.push(el);
    }
    // the meaning of any other hard word, unless the question on screen is about it or the voice is reading (a tap then moves the reading)
    const meaning = (el: HTMLElement): Word | null => {
      if (reading || !gloss) return null; const k = bare(el.textContent ?? ""), g = held.has(k) ? null : gloss.look(k);
      return g && !held.has(g.base) ? { id: `my:${g.base}`, w: g.base, s: g.ar, ar: null, ai: true, lvl: 0, x: 0, seen: false } : null;
    };
    const show = (el: HTMLElement) => {
      const slip = odd.get(el), known = el.classList.contains("kn") ? list.get(bare(el.textContent ?? "")) : undefined, w = slip ? { id: `slip:${slip.right}`, w: slip.right, s: slip.ar, ar: null, lvl: 0, x: 0, seen: false } : known ?? meaning(el); if (!w) return;
      for (const x of root.querySelectorAll(".asked")) x.classList.remove("asked"); el.classList.add("asked");
      const r = el.getBoundingClientRect(), below = r.top < 170;
      told.current?.();
      setOpen({ w, slip, ex: known ? undefined : el.closest("[data-say]")?.textContent?.trim(), x: Math.min(innerWidth - 148, Math.max(148, r.left + r.width / 2)), y: below ? r.bottom + 12 : r.top - 10, below });
    };
    const tap = (e: Event) => { const el = (e.target as HTMLElement).closest<HTMLElement>("p .w"); if (!el || getSelection()?.toString() || !(el.classList.contains("kn") || odd.has(el) || meaning(el)) || (e instanceof KeyboardEvent && e.key !== "Enter" && e.key !== " ")) return; e.preventDefault(); e.stopPropagation(); show(el); };
    // under a mouse the word shows that it can be asked
    const over = (e: Event) => { const el = (e.target as HTMLElement).closest<HTMLElement>("p .w"); if (el && !el.classList.contains("can") && meaning(el)) el.classList.add("can"); };
    const mouse = matchMedia("(hover: hover)").matches;
    root.addEventListener("click", tap); root.addEventListener("keydown", tap); if (mouse) root.addEventListener("pointerover", over);
    return () => { root.removeEventListener("click", tap); root.removeEventListener("keydown", tap); root.removeEventListener("pointerover", over); for (const el of root.querySelectorAll(".can, .asked")) el.classList.remove("can", "asked"); for (const el of marked) { el.classList.remove("kn", "slip"); el.removeAttribute("tabindex"); el.removeAttribute("role"); } setOpen(null); };
  }, [all, box, hold, reading, gloss]);
  useEffect(() => { if (!open) box.current?.querySelector(".asked")?.classList.remove("asked"); }, [open, box]);
  // a tap anywhere else, a scroll or Escape closes it
  useEffect(() => {
    if (!open) return;
    const off = (e: Event) => { if (e instanceof KeyboardEvent ? e.key === "Escape" : !(e.target instanceof Element && e.target.closest(".syn"))) setOpen(null); };
    const t = setTimeout(() => addEventListener("pointerdown", off), 0);
    addEventListener("scroll", off, { capture: true, passive: true }); addEventListener("keydown", off);
    return () => { clearTimeout(t); removeEventListener("pointerdown", off); removeEventListener("scroll", off, { capture: true }); removeEventListener("keydown", off); };
  }, [open]);
  if (!open) return null;
  const { w, ex, slip } = open, has = kept.includes(w.id), own = w.id.startsWith("my:");
  const keep = () => { if (own) void keepWord(w.w, true, ex).catch(() => setKept((k) => k.filter((x) => x !== w.id))); else rateWord(w, false); setKept((k) => [...k, w.id]); sound.good(1); };
  if (slip) return createPortal(
    <div key={w.id} className={`syn ${open.below ? "below" : ""}`} role="dialog" aria-label="خطأ طباعة في الملف" style={{ left: open.x, top: open.y }}>
      <Say id={`syn.${w.id}`} pieces={[{ key: `${w.id}.w`, text: slip.right }]} />
      <span><b dir="ltr"><s>{slip.wrong}</s> {slip.right}</b><small dir="rtl">{slip.ar}، خطأ طباعة في الملف <Ai what="تصحيح" /></small></span>
    </div>, document.body);
  return createPortal(
    <div key={w.id} className={`syn ${open.below ? "below" : ""}`} role="dialog" aria-label={`${own ? "معنى" : "مرادف"} ${w.w}`} style={{ left: open.x, top: open.y }}>
      <Say id={`syn.${w.id}`} pieces={own ? [{ key: `${w.id}.w`, text: w.w }] : [{ key: `${w.id}.w`, text: w.w, clip: `${w.id}.w` }, { key: `${w.id}.s`, text: w.s, clip: `${w.id}.s` }]} />
      {own ? <span><b dir="rtl"><Meaning w={{ ar: w.s, ai: true }} /></b><small dir="ltr">{w.w}</small></span> : <span><b dir="ltr">{w.s}</b>{w.ar ? <small><Meaning w={w} /></small> : null}</span>}
      <button type="button" className={has ? "in" : ""} disabled={has} aria-label={has ? "أُضيفت إلى كلماتك" : own ? "أضفها إلى كلماتي" : "أضفها إلى كلمات اليوم"} onClick={keep}><Icon name={has ? "check" : "plus"} size={20} /></button>
    </div>, document.body);
}
