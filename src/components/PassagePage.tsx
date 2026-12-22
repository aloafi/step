"use client";
import Link from "next/link";
import type { Model, Passage } from "@/lib/types";
import { useEffect } from "react";
import { stop } from "@/lib/voice";
import { count, Rich, Top } from "./bits";
import PassageText from "./PassageText";

export default function PassagePage({ model, passage }: { model: Model; passage: Passage }) {
  const qs = model.questions.filter((q) => q.p === passage.id);
  const i = model.passages.findIndex((p) => p.id === passage.id);
  useEffect(() => stop, []);
  return (
    <div className="page">
      <Top back={`/m/${model.id}`} />
      <PassageText p={passage} tone={i} />
      <ol className="stems">{qs.map((q) => <li key={q.id}><span dir="auto" style={{ whiteSpace: "pre-line" }}><Rich text={q.text} /></span></li>)}</ol>
      {qs.length ? <div className="dock"><div><Link className="btn" href={`/m/${model.id}/play?mode=learning&p=${passage.id}`}>ابدأ الحل ({count(qs.length)})</Link></div></div> : null}
    </div>
  );
}
