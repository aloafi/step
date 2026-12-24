"use client";
import { useEffect, useRef, useState } from "react";
import { settled, student, useLoad } from "@/lib/api";
import { MEDALS, see, seen, tier, type Counts } from "@/lib/medals";
import { sound } from "@/lib/sound";
import { confetti, Failed, Top } from "./bits";

const METAL = ["", "bronze", "silver", "gold"], SAID = ["لم يُفتح", "برونزي", "فضي", "ذهبي"];
/** Coins on a shelf. The ring round each one is the way to the next metal; a tap turns the coin over to show the count. */
export default function Medals() {
  const { data: known, failed, retry } = useLoad(() => settled().then(() => student<Counts>("get_medals")));
  const [turned, setTurned] = useState<string | null>(null), old = useRef<Record<string, number> | null>(null), [fresh, setFresh] = useState<string[]>([]);
  useEffect(() => {
    if (!known) return; old.current ??= seen();
    const won = MEDALS.filter((m) => tier(m, known) > (old.current![m.id] ?? 0)).map((m) => m.id); setFresh(won); see(known);
    if (!won.length) return; const t = setTimeout(() => { sound.done(); confetti(); }, 900); return () => clearTimeout(t);
  }, [known]);
  if (failed) return <Failed retry={retry} />;
  const data = known ?? ({} as Counts);
  return (
    <div className="page">
      <Top back="/" />
      <div className="shelf"><h1>أوسمتك</h1>
        <div className="coins">{MEDALS.map((m, k) => {
          const n = data[m.id] ?? 0, t = tier(m, data), goal = m.steps[Math.min(t, 2)], from = t ? m.steps[t - 1] : 0, part = t === 3 ? 1 : Math.max(0, (n - from) / (goal - from));
          return (
            <button key={m.id} type="button" className={`coin ${METAL[t]} ${turned === m.id ? "turned" : ""} ${fresh.includes(m.id) ? "fresh" : ""}`} style={{ "--k": k } as React.CSSProperties} aria-label={`${m.name}، ${SAID[t]}، ${n} ${t < 3 ? `من ${goal} ` : ""}${m.unit}`} onClick={() => setTurned(turned === m.id ? null : m.id)}>
              <span className="disc"><svg className="way" viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" /><circle cx="50" cy="50" r="46" pathLength={100} strokeDasharray={`${part * 100} 100`} className={part ? "" : "none"} /></svg>
                <span className="faces"><span className="front"><svg viewBox="0 0 24 24" aria-hidden="true"><path d={m.art} /></svg></span><span className="rear"><b>{n}</b>{t < 3 ? <small>من {goal}</small> : <small>اكتمل</small>}</span></span></span>
              <b>{m.name}</b><small>{m.unit}</small>
            </button>
          );
        })}</div>
      </div>
    </div>
  );
}
