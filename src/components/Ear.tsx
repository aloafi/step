"use client";
import Link from "next/link";
import { useState } from "react";
import { useDashboard } from "@/lib/api";
import { bloom } from "@/lib/bloom";
import { lengths, long, type Heard } from "@/lib/ear";
import { count, Icon, Top } from "./bits";

const NAMES = ["قصيرة", "متوسطة", "طويلة"];
/** Real passages, heard and not seen: the listening practice the source has no recordings for. */
export default function Ear({ list }: { list: Heard[] }) {
  const { data: d } = useDashboard(), done = (x: Heard) => (d?.passages[x.id] ?? 0) >= x.n;
  const sets = lengths(list), next = d ? list.find((x) => !done(x)) ?? list[0] : list[0], [pick, setPick] = useState<number | null>(null);
  const set = pick ?? Math.max(0, sets.findIndex((s) => s.includes(next))), to = (x: Heard) => `/m/${x.m}/play?mode=learning&p=${x.id}&ear=1`;
  return (
    <div className="page c-orange">
      <Top back="/s/listening" />
      <div className="head"><div><h1>درّب أذنك</h1><p>قطع القراءة بالصوت ونصها مخفي. اسمع ثم أجب</p></div></div>
      {next ? <Link className="comb-card ear-card" href={to(next)} onClick={bloom}><b><bdi>{next.name}</bdi><small dir="ltr">{long(next.s)}</small></b><span className="waves" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ "--k": i } as React.CSSProperties} />)}</span></Link> : null}
      <div className="seg" role="group" aria-label="طول القطعة">{NAMES.map((n, i) => <button key={n} type="button" aria-pressed={set === i} onClick={() => setPick(i)}>{n}</button>)}</div>
      <div className="bars ears" key={set}>
        {sets[set].map((x, i) => (
          <Link key={x.id} href={to(x)} className={`bar h${i % 8}`} style={{ "--i": Math.min(i, 9) } as React.CSSProperties}>
            <span className="num">{long(x.s)}</span>
            <span className="name" dir="auto">{x.name}{x.ar ? <small dir="rtl" style={{ textAlign: "left" }}>{x.ar}</small> : null}</span>
            {done(x) ? <span className="all" role="img" aria-label="حُلّت كلها"><Icon name="check" size={18} /></span> : <span className="cnt" dir="rtl">{count(x.n)}</span>}
          </Link>
        ))}
      </div>
    </div>
  );
}
