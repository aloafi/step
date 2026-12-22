"use client";
import { useEffect, useMemo, useRef } from "react";
import { passageTitle, type Passage } from "@/lib/types";
import { sentences } from "@/lib/spoken";
import { useVoice } from "@/lib/voice";
import { Rich } from "./bits";
import { Say } from "./Say";

export default function PassageText({ p, tone }: { p: Passage; tone: number }) {
  const lines = useMemo(() => (p.text?.split("\n").filter(Boolean) ?? []).map((t) => ({ head: t.startsWith("## "), bits: sentences(t.replace(/^## /, "")) })), [p.text]);
  const id = `p:${p.id}`, voice = useVoice(), box = useRef<HTMLElement>(null);
  const pieces = useMemo(() => lines.flatMap((l, i) => l.bits.map((text, k) => ({ key: `${id}.${i}.${k}`, text }))), [lines, id]);
  useEffect(() => { if (voice.group === id) box.current?.querySelector(".saying")?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [voice.key, voice.group, id]);
  return (
    <>
      <div className={`ptitle h${tone % 8}`} dir="auto">{passageTitle(p)}</div>
      {p.audio ? <audio controls preload="none" src={p.audio} style={{ width: "100%", marginBottom: 14 }} /> : null}
      {lines.length ? <div className="say-row"><Say id={id} pieces={pieces} label="استمع للقطعة" bar /></div> : null}
      {p.text || p.figs.length ? (
        <article className="reading" lang="en" ref={box}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.figs.map((f) => <figure key={f.src}><img src={f.src} width={f.w} height={f.h} alt={`رسم من المصدر، صفحة ${f.page}`} /></figure>)}
          {lines.map((l, i) => {
            const inner = l.bits.map((t, k) => <span key={k} className={voice.key === `${id}.${i}.${k}` ? "saying" : undefined}><Rich text={t} /></span>);
            return l.head ? <h3 key={i}>{inner}</h3> : <p key={i}>{inner}</p>;
          })}
        </article>
      ) : null}
    </>
  );
}
