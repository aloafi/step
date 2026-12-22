"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { passageTitle, type Passage } from "@/lib/types";
import { passageLines } from "@/lib/spoken";
import { play, useVoice } from "@/lib/voice";
import { Rich } from "./bits";
import { Say } from "./Say";

export default function PassageText({ p, tone }: { p: Passage; tone: number }) {
  const lines = useMemo(() => passageLines(p.text), [p.text]);
  const id = `p:${p.id}`, voice = useVoice(), box = useRef<HTMLElement>(null);
  const pieces = useMemo(() => lines.flatMap((l, i) => l.bits.map((text, k) => ({ key: `${id}.${i}.${k}`, text, clip: `${p.id}.${i}-${k}` }))), [lines, id, p.id]);
  useEffect(() => { if (voice.group === id) box.current?.querySelector(".saying")?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [voice.key, voice.group, id]);
  const on = voice.group === id;
  // text size, kept for every passage
  const [size, setSize] = useState(0);
  useEffect(() => { try { setSize(Number(localStorage.getItem("step-size")) || 0); } catch {} }, []);
  const grow = () => { const n = (size + 1) % 4; setSize(n); try { localStorage.setItem("step-size", String(n)); } catch {} };
  // while it reads, a tap on a sentence moves the reading there; selecting text does not
  const jump = (e: React.MouseEvent) => {
    if (!on || getSelection()?.toString()) return;
    const key = (e.target as HTMLElement).closest<HTMLElement>("[data-say]")?.dataset.say, to = pieces.findIndex((x) => x.key === key);
    if (to >= 0) void play(id, pieces, to);
  };
  return (
    <>
      <div className={`ptitle h${tone % 8}`} dir="auto">{passageTitle(p)}</div>
      {p.audio ? <audio controls preload="none" src={p.audio} style={{ width: "100%", marginBottom: 14 }} /> : null}
      {lines.length ? <div className={`say-row stick ${on ? "live" : ""}`}><Say id={id} pieces={pieces} label="استمع للقطعة" bar resume /><button type="button" className="size" onClick={grow} aria-label={`حجم الخط ${size + 1} من 4`}>Aa</button>{on ? <small>اضغط أي جملة لتقرأ منها</small> : null}</div> : null}
      {p.text || p.figs.length ? (
        <article className={`reading ${on ? "live" : ""}`} style={{ fontSize: 17 + size * 2 }} onClick={jump} lang="en" ref={box} data-trace="">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.figs.map((f) => <figure key={f.src}><img src={f.src} width={f.w} height={f.h} alt={`رسم من المصدر، صفحة ${f.page}`} /></figure>)}
          {lines.map((l, i) => {
            const inner = l.bits.map((t, k) => <span key={k} data-say={`${id}.${i}.${k}`} className={voice.key === `${id}.${i}.${k}` ? "saying" : undefined}><Rich text={t} /></span>);
            return l.head ? <h3 key={i}>{inner}</h3> : <p key={i}>{inner}</p>;
          })}
        </article>
      ) : null}
    </>
  );
}
