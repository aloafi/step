"use client";
import { useEffect, useState } from "react";
import { Icon } from "./bits";

const paint = (dark: boolean) => document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", dark ? "#14181b" : "#f7f7f7"));
/** Light or dark, remembered on the device. A line in the page head applies it before anything is drawn. */
export default function Theme() {
  const [dark, setDark] = useState(false);
  useEffect(() => { const d = document.documentElement.dataset.theme === "dark"; setDark(d); paint(d); }, []);
  const flip = () => {
    const next = !dark, go = () => { if (next) document.documentElement.dataset.theme = "dark"; else delete document.documentElement.dataset.theme; paint(next); };
    setDark(next); try { localStorage.setItem("step-theme", next ? "dark" : "light"); } catch {}
    if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(go); else go();
  };
  return <button type="button" className="icon-btn" onClick={flip} aria-label={dark ? "الوضع الفاتح" : "الوضع الليلي"}><Icon name={dark ? "sun" : "moon"} size={24} /></button>;
}
