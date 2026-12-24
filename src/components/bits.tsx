"use client";
import Link from "next/link";
import { Fragment, useEffect, useState, type ReactNode } from "react";
import Theme from "./Theme";

/** The product mark, and the only progress picture in the app: five steps that fill as you climb. */
export function Stairs({ value = 1, className = "" }: { value?: number; className?: string }) {
  const lit = value <= 0 ? 0 : Math.max(1, Math.round(value * 5));
  return (
    <svg className={`stairs ${className}`} viewBox="0 0 50 40" fill="currentColor" aria-hidden="true">
      {[0, 1, 2, 3, 4].map((i) => (
        <rect key={i} x={i * 10} y={32 - i * 8} width="8.4" height={8 + i * 8} rx="2" className={i < lit ? "lit" : undefined} opacity={i < lit ? 1 : 0.22} style={{ "--i": i } as React.CSSProperties} />
      ))}
    </svg>
  );
}

const paths = {
  off: "M4 4l16 16M12 19h.01M8.6 15.4a5 5 0 0 1 5-1.1M5.2 11.9a10 10 0 0 1 4-2.3M2.5 8.4a14 14 0 0 1 3.7-2.3M10.8 5a14 14 0 0 1 10.7 3.4M15.2 10a10 10 0 0 1 3.6 1.9",
  text: "M4 6h16M4 12h16M4 18h9", close: "M6 6l12 12M18 6L6 18", plus: "M12 5v14M5 12h14", back: "M9 5l7 7-7 7", check: "M5 13l4 4L19 7", cross: "M7 7l10 10M17 7L7 17",
  flame: "M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 1-3-1-5 1-9z", grid: "M5 5h5v5H5zM14 5h5v5h-5zM5 14h5v5H5zM14 14h5v5h-5z",
  user: "M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20c.8-3.6 3.8-5 7.5-5s6.7 1.4 7.5 5", eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z", veil: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5zM4.5 3.5l15 17", walk: "M4 7h9M4 12h6M4 17h9M16 8l4 4-4 4", target: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z", sound: "M4 10v4h4l5 4V6L8 10zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11", stop: "M7 7h10v10H7z", moon: "M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z", sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19", find: "M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zM15.5 15.5L20 20", keep: "M7 4h10v16l-5-4-5 4z", again: "M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4", mute: "M4 10v4h4l5 4V6L8 10zM17 10l4 4M21 10l-4 4", clock: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4.5l3 1.8", book: "M5 5h5a2 2 0 0 1 2 2v13a2 2 0 0 0-2-2H5zM19 5h-5a2 2 0 0 0-2 2v13a2 2 0 0 1 2-2h5z", bulb: "M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5.9 1.1.9 1.9h5.4c0-.8.3-1.4.9-1.9A6 6 0 0 0 12 3z", send: "M12 15V4M7.5 8L12 3.5 16.5 8M5 13v7h14v-7", flag: "M6 21V4h11l-2 4 2 4H6",
};
export function Icon({ name, size = 24 }: { name: keyof typeof paths; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>
  );
}

export function Top({ back, children, end }: { back?: string; children?: ReactNode; end?: ReactNode }) {
  return (
    <header className="top">
      {back ? <Link className="icon-btn" href={back} aria-label="رجوع"><Icon name="back" /></Link> : null}
      <Link href="/" className="brand"><Stairs /><span>STEP MASTER</span></Link>
      <span className="grow" />
      {children}
      <Theme />
      {end}
    </header>
  );
}

export const Loading = () => <div className="load" role="status"><Stairs value={1} /><span className="sr">جارٍ التحميل</span></div>;
/** A screen with nothing on it but why, and the way on. */
export function Nothing({ icon, tone, title, children }: { icon: keyof typeof paths; tone: string; title: string; children: ReactNode }) {
  return <div className={`empty whole c-${tone}`}><i aria-hidden="true"><Icon name={icon} size={52} /></i><h1>{title}</h1>{children}</div>;
}
export function Failed({ retry }: { retry: () => void }) {
  // tries by itself when the connection is back
  useEffect(() => { addEventListener("online", retry); return () => removeEventListener("online", retry); }, [retry]);
  return <Nothing icon="off" tone="orange" title="تعذّر الاتصال"><button className="btn" onClick={retry}>أعد المحاولة</button></Nothing>;
}

/** [u]word[/u] marks words underlined inside the original question; `words` makes every word its own span, so the voice can colour it */
/** With `signs` (start, end, start, end in the text as it is stored) those words are marked. */
export function Rich({ text, words = false, signs }: { text: string; words?: boolean; signs?: number[] }) {
  if (signs?.length) {
    const parts: React.ReactNode[] = []; let at = 0;
    for (let i = 0; i < signs.length; i += 2) { parts.push(<Rich key={`t${i}`} text={text.slice(at, signs[i])} words={words} />, <em key={i} className="sign" style={{ "--k": i / 2 } as React.CSSProperties}><Rich text={text.slice(signs[i], signs[i + 1])} words={words} /></em>); at = signs[i + 1]; }
    return <>{parts}<Rich text={text.slice(at)} words={words} /></>;
  }
  const cut = (t: string) => (words ? t.split(/(\s+)/).map((w, k) => (/\S/.test(w) ? <span key={k} className="w">{w}</span> : w)) : t);
  return <>{text.split(/(\[u\][\s\S]*?\[\/u\])/).map((s, i) => (s.startsWith("[u]") ? <u key={i}>{cut(s.slice(3, -4))}</u> : <Fragment key={i}>{cut(s)}</Fragment>))}</>;
}
export const plain = (t: string) => t.replace(/\[\/?u\]/g, "");
export const tries = (n: number) => (n === 1 ? "محاولة" : n === 2 ? "محاولتان" : `${n} ${n <= 10 ? "محاولات" : "محاولة"}`);
export { count } from "@/lib/types";
/** in how many models a question appears */
export const times = (n: number) => `تكرر في ${n === 2 ? "نموذجين" : n <= 10 ? `${n} نماذج` : `${n} نموذجًا`}`;
/** the same for a passage */
export const came = (n: number) => times(n).replace("تكرر", "تكررت");
export const Ai = ({ what = "ترجمة" }: { what?: string }) => <abbr className="ai" title={`${what} بالذكاء الاصطناعي`} aria-label={`${what} بالذكاء الاصطناعي`}>AI</abbr>;
/** The proof sentence in Arabic, under the sentence itself, for whoever asks */
export function Gist({ text, own = false }: { text?: string; /** from the source, not from AI */ own?: boolean }) {
  const [open, setOpen] = useState(false); if (!text) return null;
  return <span className="gist" dir="rtl"><button type="button" aria-expanded={open} onClick={(e) => { e.stopPropagation(); setOpen(!open); }}>ترجمة</button>{open ? <span className="fold"><span><span className="ar">{text}{own ? null : <>{"\u00a0"}<Ai /></>}</span></span></span> : null}</span>;
}
/** The one line that says why an answer is right. English words and patterns inside it keep their own direction. */
export function Why({ text }: { text?: string | null }) {
  if (!text) return null;
  const parts = text.split(/((?:'s )?[A-Za-z][A-Za-z0-9' +\/,.()-]*[A-Za-z0-9)]|[A-Za-z])/), en = (x: string, k: number) => <b key={k} dir="ltr" lang="en" className={x.length < 25 ? "unbroken" : undefined}>{x}</b>;
  // the last word and the mark stay on one line
  while (parts.length > 1 && !parts.at(-1)) parts.pop();
  const n = parts.length - 1, last = parts[n], cut = n % 2 ? (last.length < 25 ? 0 : -1) : last.lastIndexOf(" ") + 1;
  return <p className="why" dir="rtl">{parts.slice(0, n).map((x, k) => (k % 2 ? en(x, k) : x))}{cut < 0 ? en(last, n) : last.slice(0, cut)}<span className="unbroken">{cut < 0 ? null : n % 2 ? en(last, n) : last.slice(cut)} <Ai what="شرح" /></span></p>;
}
/** the wrong word of a question struck out, and what belongs there */
export const Fixed = ({ was, now, quiet }: { was?: string | null; now?: string; /** the line under it carries the mark for both */ quiet?: boolean }) => was && now ? <p className="fixed" dir="ltr"><span className="sr">التصحيح: </span><s>{was.replace(/[.,]$/, "").trim()}</s>{now === "-" ? <em dir="rtl">تُحذف</em> : <><i aria-hidden="true" /><b>{now}</b></>}{quiet ? null : <Ai what="تصحيح" />}</p> : null;
/** the Arabic meaning of a word, marked when the source has none and it was written by AI */
/** Three words of the source whose printed meaning is not the one a dictionary gives: the pair stays as printed, with the usual meaning beside it. */
const USUAL: Record<string, string> = { v020: "يعاني", v038: "متردد، لم يقرر", v051: "ينجز، يحقق" };
export const Meaning = ({ w, mark = true }: { w: { id?: string; ar: string | null; ai?: boolean }; /** without the AI badge, where one line speaks for the whole list */ mark?: boolean }) => {
  const usual = USUAL[w.id ?? ""];
  return <>{w.ar}{w.ar && w.ai && mark ? <Ai /> : null}{usual ? <> (المعتاد: {usual}{mark ? <Ai /> : null})</> : null}</>;
};
export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

export function confetti() {
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  const c = document.createElement("canvas"), g = c.getContext("2d");
  if (!g) return;
  Object.assign(c.style, { position: "fixed", inset: "0", width: "100%", height: "100%", pointerEvents: "none", zIndex: "50" });
  c.width = innerWidth; c.height = innerHeight; document.body.append(c);
  const colors = ["#58cc02", "#1cb0f6", "#ff9600", "#ff4b4b", "#b691ff"];
  const bits = Array.from({ length: 110 }, () => ({ x: c.width / 2, y: c.height * 0.45, vx: (Math.random() - 0.5) * 17, vy: -Math.random() * 15 - 4, s: 6 + Math.random() * 6, r: Math.random() * 6, k: colors[Math.floor(Math.random() * 5)] }));
  const t0 = performance.now();
  const step = (t: number) => {
    g.clearRect(0, 0, c.width, c.height);
    for (const b of bits) { b.x += b.vx; b.y += b.vy; b.vy += 0.45; b.vx *= 0.985; b.r += 0.12; g.save(); g.translate(b.x, b.y); g.rotate(b.r); g.fillStyle = b.k; g.fillRect(-b.s / 2, -b.s / 2, b.s, b.s * 0.6); g.restore(); }
    if (t - t0 < 1900) requestAnimationFrame(step); else c.remove();
  };
  requestAnimationFrame(step);
}
