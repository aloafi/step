/** A tapped card opens up over the screen while the next page takes its place behind it. Only paint, no waiting: the page changes at once either way. */
export function bloom(e: React.MouseEvent<HTMLElement>) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.button || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const el = e.currentTarget, r = el.getBoundingClientRect(), c = getComputedStyle(el), d = document.createElement("div");
  if (!d.animate) return;
  Object.assign(d.style, { position: "fixed", inset: "0", zIndex: "40", pointerEvents: "none", background: c.backgroundColor });
  d.setAttribute("aria-hidden", "true"); document.body.append(d);
  const w = document.documentElement.clientWidth, from = `inset(${r.top}px ${w - r.right}px ${innerHeight - r.bottom}px ${r.left}px round ${c.borderTopLeftRadius})`;
  d.animate([{ clipPath: from, opacity: 1 }, { clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 1, offset: 0.5, easing: "ease-out" }, { clipPath: "inset(0px 0px 0px 0px round 0px)", opacity: 0 }], { duration: 420, easing: "cubic-bezier(.3, 0, .2, 1)" }).finished.finally(() => d.remove());
}
