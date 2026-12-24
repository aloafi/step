"use client";
import { useEffect, useRef, useState } from "react";
import { GRAMMAR } from "@/lib/skills";
import { markToday } from "@/lib/trail";
import { Top } from "./bits";
import { Rules } from "./RuleCard";

/** Every grammar rule on one page, to go over before the exam. The pieces of a topic drop in as it comes into view, the bar on top follows, and a rule opens questions of its own. */
export default function Handbook() {
  const [at, setAt] = useState(GRAMMAR[0].id), bar = useRef<HTMLElement>(null), page = useRef<HTMLDivElement>(null);
  useEffect(() => markToday("rules"), []);
  useEffect(() => {
    const cards = [...page.current!.querySelectorAll<HTMLElement>("section")];
    const come = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); come.unobserve(e.target); } }), { rootMargin: "0px 0px 80px" });
    cards.forEach((c) => come.observe(c));
    // the topic whose top passed the bar last is the one being read
    let wait = 0;
    const look = () => { wait = 0; const low = scrollY + innerHeight > document.documentElement.scrollHeight - 8; const now = low ? cards.at(-1) : cards.findLast((c) => c.getBoundingClientRect().top < 150); setAt((now ?? cards[0]).id); };
    const on = () => { wait ||= requestAnimationFrame(look); };
    addEventListener("scroll", on, { passive: true });
    return () => { come.disconnect(); removeEventListener("scroll", on); cancelAnimationFrame(wait); };
  }, []);
  useEffect(() => { const b = bar.current, a = b?.querySelector<HTMLElement>("[aria-current]"); if (b && a) b.scrollTo({ left: a.offsetLeft - (b.clientWidth - a.offsetWidth) / 2, behavior: "smooth" }); }, [at]);
  return (
    <div className="page handbook" ref={page}>
      <Top back="/skills" />
      <h1>ملخص القواعد</h1>
      <nav className="hot" aria-label="المواضيع" ref={bar}>{GRAMMAR.map((s) => <a key={s.id} href={`#${s.id}`} aria-current={at === s.id ? "true" : undefined} dir="auto" onClick={(e) => { e.preventDefault(); document.getElementById(s.id)?.scrollIntoView(); history.replaceState(history.state, "", `#${s.id}`); }}>{s.name}</a>)}</nav>
      {GRAMMAR.map((s) => <section key={s.id} id={s.id}><h2 dir="auto">{s.name}</h2><Rules id={s.id} all drill /></section>)}
      <p className="note">شرح مولّد بالذكاء الاصطناعي</p>
    </div>
  );
}
