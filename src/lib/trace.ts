"use client";
import { places } from "./spoken";
import { onWord } from "./voice";

/** A soft green mark that glides from word to word while the voice reads. It lies under the text and never touches it. */
let mark: HTMLElement | null = null, now = "", words: [number, number][] = [], el: HTMLElement | null = null, box: HTMLElement | null = null, line = -1;

function range(root: HTMLElement, from: number, to: number) {
  const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), r = document.createRange(); let at = 0, open = false;
  for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null) {
    const end = at + n.length;
    if (!open && from < end) { r.setStart(n, from - at); open = true; }
    if (open && to <= end) { r.setEnd(n, to - at); return r; }
    at = end;
  }
  return null;
}
function hide() { if (mark) { const old = mark; old.style.opacity = "0"; setTimeout(() => old.remove(), 300); } mark = null; now = ""; el = box = null; line = -1; }

let on = false;
export function startTrace() {
  if (on) return; on = true;
  onWord((key, i) => {
    if (!key) return hide();
    if (key !== now || !el?.isConnected || !mark?.isConnected) {
      const next = document.querySelector<HTMLElement>(`[data-say="${CSS.escape(key)}"]`), into = next && (next.closest<HTMLElement>("[data-trace]") ?? next);
      if (!next || into !== box || !mark?.isConnected) hide(); // the next sentence of the same passage keeps the same mark
      if (!next) return;
      el = next; now = key; words = places(el.textContent ?? ""); box = into;
      if (!mark) { mark = document.createElement("i"); mark.className = "mark"; mark.setAttribute("aria-hidden", "true"); box!.append(mark); }
    }
    const w = words[Math.min(i, words.length - 1)], r = w && el && range(el, w[0], w[1])?.getClientRects()[0]; if (!r || !box || !mark || !r.width) return;
    const b = box.getBoundingClientRect(), x = r.left - b.left - box.clientLeft + box.scrollLeft - 4, y = r.top - b.top - box.clientTop + box.scrollTop - 1;
    const glide = line >= 0 && Math.abs(line - y) < r.height / 2; line = y;
    // along a line it glides; to a new line it fades in place instead of flying across the text
    if (!glide) { mark.style.transition = "none"; mark.style.opacity = "0"; }
    mark.style.transform = `translate(${x}px, ${y}px)`; mark.style.width = `${r.width + 8}px`; mark.style.height = `${r.height + 2}px`;
    if (!glide) { void mark.offsetWidth; mark.style.transition = ""; }
    mark.style.opacity = "1";
  });
}
