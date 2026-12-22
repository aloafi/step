"use client";
import { places } from "./spoken";
import { onWord } from "./voice";

/** The word being said turns green and fades back once it is over. Words are their own spans (Rich with `words`); only their class changes here. */
let now = "", root: HTMLElement | null = null, spots: [number, number][] = [], spans: { el: Element; from: number; to: number }[] = [], lit: Element[] = [];

function light(next: Element[]) { for (const e of lit) if (!next.includes(e)) e.classList.remove("now"); for (const e of next) e.classList.add("now"); lit = next; }

let on = false;
export function startTrace() {
  if (on) return; on = true;
  onWord((key, i) => {
    if (!key) { light([]); now = ""; root = null; return; }
    if (key !== now || !root?.isConnected) {
      light([]); now = key; root = document.querySelector<HTMLElement>(`[data-say="${CSS.escape(key)}"]`); if (!root) return;
      spots = places(root.textContent ?? ""); spans = [];
      const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); let at = 0;
      for (let n = walk.nextNode(); n; n = walk.nextNode()) { const len = n.textContent!.length, el = n.parentElement!; if (el.classList.contains("w")) spans.push({ el, from: at, to: at + len }); at += len; }
    }
    const s = spots[Math.min(i, spots.length - 1)]; if (s) light(spans.filter((x) => x.from < s[1] && x.to > s[0]).map((x) => x.el));
  });
}
