"use client";
import Link from "next/link";
import { useDashboard } from "@/lib/api";
import { SECTIONS, type ModelCard, type SectionId } from "@/lib/types";
import { count, Icon, Stairs, Top } from "./bits";
import Wave from "./Wave";

export default function Section({ id, models }: { id: SectionId; models: ModelCard[] }) {
  const s = SECTIONS.find((x) => x.id === id)!;
  const { data: d } = useDashboard();
  return (
    <div className={`page c-${s.color}`}>
      <Top back="/" />
      <div className="head"><h1 dir="ltr">{s.en}</h1><p>{models.length} نموذج</p><Link className="icon-btn end" href="/search" aria-label="البحث"><Icon name="find" /></Link></div>
      <div className="models">
        {models.map((m) => {
          const p = d?.models[m.id], r = p ? Math.min(1, p.done / m.q) : 0;
          return (
            <Link key={m.id} href={`/m/${m.id}`} aria-label={`${m.title}، ${count(m.q)}`} className={`model ${r === 1 ? "done" : ""}`}>
              <Wave value={r} />
              <span className="t"><b>{String(m.n).padStart(2, "0")}</b><Stairs value={r} /></span>
              <span className="n">{count(m.q)}</span>
              {p && r > 0 ? <span className="n">{Math.round(r * 100)}%{p.attempts ? ` (${p.attempts === 1 ? "محاولة" : `${p.attempts} محاولات`})` : ""}</span> : null}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
