"use client";
import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { rpc } from "./api";

type Lines = (string | null)[];
const asked = new Map<string, Promise<Lines | null>>();
/** a passage said shortly in Arabic, one entry for each of its lines; asked for once */
function getBrief(id: string) {
  const had = asked.get(id); if (had) return had;
  const b = rpc<Lines | null>("get_brief", { p_id: id }); asked.set(id, b); b.catch(() => asked.delete(id)); return b;
}
/** Each paragraph of a passage in short Arabic, fetched when asked for. The paragraph being read stays where it is while the lines open around it. */
export function useBrief(id: string, box: RefObject<HTMLElement | null>) {
  const [lines, setLines] = useState<Lines>([]), [state, setState] = useState<"" | "wait" | "on" | "lost">(""), held = useRef<[Element, number] | null>(null);
  const scroller = () => { const side = box.current?.closest(".passage-side"); return side && side.scrollHeight > side.clientHeight + 4 && getComputedStyle(side).overflowY !== "visible" ? side : null; };
  const turn = (to: "" | "on") => {
    const edge = (scroller()?.getBoundingClientRect().top ?? 0) + 70, rows = [...(box.current?.children ?? [])], at = rows.findIndex((x) => x.getBoundingClientRect().bottom > edge);
    held.current = at > 0 ? [rows[at], rows[at].getBoundingClientRect().top] : null; setState(to);
  };
  useLayoutEffect(() => { const h = held.current; held.current = null; if (h) (scroller() ?? window).scrollBy({ top: h[0].getBoundingClientRect().top - h[1], behavior: "instant" }); }, [state]); // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = () => {
    if (state === "on") return turn(""); if (state === "wait") return;
    setState("wait"); getBrief(id).then((b) => { if (!b) return setState("lost"); setLines(b); turn("on"); }, () => setState("lost"));
  };
  return { state, line: (i: number) => (state === "on" ? lines[i] : null), toggle, /** a finger is on the button: start now */ soon: () => void getBrief(id).catch(() => {}) };
}
