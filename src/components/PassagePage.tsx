"use client";
import Link from "next/link";
import type { Passage } from "@/lib/types";
import { useEffect } from "react";
import { stop } from "@/lib/voice";
import { came, count, Rich, Top } from "./bits";
import PassageText from "./PassageText";

export default function PassagePage({ model, passage, tone, often, stems: qs }: { model: string; passage: Passage; tone: number; /** in how many models it came back */ often?: number; stems: { id: string; text: string }[] }) {
  useEffect(() => stop, []);
  return (
    <div className="page">
      <Top back={`/m/${model}`} />
      {often ? <span className="chip often" dir="rtl" style={{ marginBottom: 12 }}>{came(often)}</span> : null}
      <PassageText p={passage} tone={tone} page hold="" />
      {passage.scene ? <p className="scene" dir="rtl">{passage.scene}</p> : null}
      {model[0] === "r" && !passage.text && !passage.figs.length ? <p className="whence" dir="rtl">نص القطعة غير موجود في الملف، فيه أسئلتها فقط</p> : null}
      <ol className="stems">{qs.map((q) => <li key={q.id}><span dir="auto" style={{ whiteSpace: "pre-line" }}><Rich text={q.text} /></span></li>)}</ol>
      {qs.length ? <div className="dock under"><div><Link className="btn" href={`/m/${model}/play?mode=learning&p=${passage.id}`}>ابدأ الحل ({count(qs.length)})</Link></div></div> : null}
    </div>
  );
}
