"use client";
import Link from "next/link";
import { useState } from "react";
import { settled, student, useLoad } from "@/lib/api";
import { GRAMMAR, READING, SKILLS, weakest, type Level, type Skill } from "@/lib/skills";
import { Failed, Icon, Top } from "./bits";
import RuleCard from "./RuleCard";

const ROWS = [4, 3, 4, 3, 4, 3];
const rows = (list: Skill[], shape: number[]) => { const out: Skill[][] = []; let i = 0; for (const n of shape) { out.push(list.slice(i, i + n)); i += n; } return out.filter((r) => r.length); };

/** A honeycomb of skills. The liquid is how many of the last ten answers were right; its colour, how sure they are. */
export default function Skills() {
  const { data: known, failed, retry } = useLoad(() => settled().then(() => student<Record<string, Level>>("get_skills")));
  const [open, setOpen] = useState<string | null>(null);
  if (failed) return <Failed retry={retry} />;
  const data = known ?? {}; // the map stands at once, its colours rise when they are known
  const weak = weakest(data), now = open ? data[open] : null;
  let k = 0;
  const comb = (list: Skill[], shape: number[], cls = "") => (
    <div className={`comb ${cls}`} style={{ "--cols": Math.max(...shape) } as React.CSSProperties}>
      {rows(list, shape).map((r, i) => <div key={i}>{r.map((s) => {
        const l = data[s.id], share = l ? l.c / l.n : 0, tone = !l ? "" : share >= 0.8 ? "good" : share >= 0.5 ? "mid" : "low";
        return <button key={s.id} type="button" className={`hex ${tone} ${weak === s.id ? "weak" : ""} ${l && l.c >= 9 ? "full" : ""}`} style={{ "--k": k++, "--r": l ? Math.max(0.12, l.c / 10) : 0 } as React.CSSProperties} aria-label={`${s.name}${l ? `، ${l.c} صحيحة من آخر ${l.n}` : "، لم تبدأ"}`} onClick={() => setOpen(s.id)}><i key={known ? 1 : 0} aria-hidden="true" /><span dir="auto">{s.name}</span></button>;
      })}</div>)}
    </div>
  );
  return (
    <div className="page">
      <Top back="/s/grammar" />
      <div className="skills">
        <h1>خريطة مهاراتك</h1>
        {!known ? <span className="btn" aria-hidden="true" style={{ visibility: "hidden" }}>.</span> : weak ? <Link className="btn c-orange" href={`/train?s=${weak}`}><Icon name="target" size={22} />قوِّ أضعف مهارة: <bdi>{SKILLS[weak].name}</bdi></Link> : GRAMMAR.filter((s) => !data[s.id]).length > 5 ? <Link className="btn c-orange" href="/quick"><Icon name="target" size={22} />اكشف خريطتك</Link> : null}
        {comb(GRAMMAR, ROWS)}
        <Link className="btn" href="/rules"><Icon name="book" size={22} />ملخص القواعد</Link>
        <h2 dir="ltr">Reading</h2>
        {comb(READING, [3, 2], "wide")}
      </div>
      {open ? <RuleCard key={open} id={open} drill close={() => setOpen(null)}>
        {now ? <div className="last-ten" role="img" aria-label={`${now.c} صحيحة من آخر ${now.n}`}>{Array.from({ length: 10 }, (_, i) => <i key={i} className={i < now.c ? "yes" : i < now.n ? "no" : ""} style={{ "--k": i } as React.CSSProperties} />)}</div> : null}
        <Link className="btn c-green" href={`/train?s=${open}`}>تدرّب</Link>
      </RuleCard> : null}
    </div>
  );
}
