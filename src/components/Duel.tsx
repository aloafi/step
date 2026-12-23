"use client";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { settled, student, type Attempt } from "@/lib/api";
import { useMe } from "@/lib/me";
import type { Question, Run } from "@/lib/types";
import { clock, count, Failed, Icon, Loading, Top } from "./bits";
import Flame from "./Flame";
import Player from "./Player";
import Race, { ahead, right } from "./Race";

type Room = { code: string; host: string; mine: boolean; n: number; players: number; full?: boolean; done?: boolean; runs?: Run[]; questions?: Question[] } & Partial<Attempt>;
export const makeDuel = (attempt: string | null, name = "") => settled().then(() => student<string>("new_duel", { p_attempt: attempt, p_name: name || null }));
export const nick = () => { try { return localStorage.getItem("step-nick") ?? ""; } catch { return ""; } };

/** The same questions for two friends behind a link, then a race between their two fires. */
export default function Duel() {
  const me = useMe(), [code, setCode] = useState<string | null>(null), [room, setRoom] = useState<Room | null>(null), [none, setNone] = useState(false), [bad, setBad] = useState(false), [name, setName] = useState(""), [busy, setBusy] = useState(false), [told, setTold] = useState(false), [foe, setFoe] = useState(0);
  const born = useRef(false);
  const load = useCallback((c: string, start = false, as = "") => { setBad(false); return settled().then(() => student<Room | null>("get_duel", { p_code: c, p_start: start, p_name: as || null })).then((r) => { if (r) setRoom(r); else setNone(true); }).catch(() => setBad(true)); }, []);
  const fresh = useCallback(() => { setBad(false); setRoom(null); setNone(false); setCode(null); void makeDuel(null, nick()).then((c) => { history.replaceState(null, "", `/duel?c=${c}`); setCode(c); return load(c, true, nick()); }).catch(() => setBad(true)); }, [load]);
  useEffect(() => {
    if (born.current) return; born.current = true; setName(nick()); const c = new URLSearchParams(location.search).get("c");
    if (c === null) fresh(); else if (/^[a-z2-9]{8}$/.test(c)) { setCode(c); void load(c); } else setNone(true);
  }, [fresh, load]);
  // someone waiting for the other side sees the race begin by itself
  const alone = !!room?.done && (room.runs?.length ?? 0) < 2;
  useEffect(() => { if (!alone || !code) return; let n = 0; const t = setInterval(() => { if (!document.hidden && n++ < 60) void student<Room | null>("get_duel", { p_code: code }).then((r) => { if (r && (r.runs?.length ?? 0) > 1) setRoom(r); }).catch(() => {}); }, 10000); return () => clearInterval(t); }, [alone, code]);

  if (none) return <div className="empty"><strong>هذا التحدي غير موجود</strong><button className="btn" onClick={fresh}>ابدأ تحديًا جديدًا</button><Link className="textlink" href="/">الرئيسية</Link></div>;
  if (bad) return <Failed retry={() => (code ? void load(code) : fresh())} />;
  if (!room) return <Loading />;
  if (room.full) return <div className="empty"><strong>اكتمل عدد هذا التحدي</strong><button className="btn" onClick={fresh}>ابدأ تحديًا جديدًا</button></div>;
  if (room.id && !room.done && room.questions) return <Player modelId={null} mode="learning" passages={[]} questions={room.questions} exit="/" tone="blue" given={room as Attempt} onDone={() => { setRoom(null); void load(room.code); }} />;

  if (!room.id) {
    const go = () => { if (busy) return; setBusy(true); if (!me) try { localStorage.setItem("step-nick", name.trim()); } catch {} void load(room.code, true, name.trim()).finally(() => setBusy(false)); };
    return (
      <div className="page c-blue">
        <Top back="/" />
        <form className="meet" onSubmit={(e) => { e.preventDefault(); go(); }}>
          <div className="face-off" aria-hidden="true"><Flame lit /><i /><span className="blue"><Flame lit /></span></div>
          <h1>تحدٍّ من <bdi>{room.host}</bdi></h1><p>{count(room.n)}، نفسها لكما</p>
          {me ? null : <input className="field" aria-label="اسمك" placeholder="اسمك (اختياري)" maxLength={16} value={name} onChange={(e) => setName(e.target.value)} dir={name ? "auto" : "rtl"} />}
          <button className="btn c-green" disabled={busy}>اقبل التحدي</button>
        </form>
      </div>
    );
  }
  const runs = room.runs ?? [], mine = runs.find((r) => r.me)!, rivals = runs.filter((r) => !r.me).sort((a, b) => ahead(b, a)), rival = rivals[Math.min(foe, rivals.length - 1)];
  const share = async () => {
    const url = `${location.origin}/duel?c=${room.code}`, text = `جبت ${right(mine)} من ${room.n} في STEP. تقدر تغلبني؟\n${url}`;
    try { if (navigator.share && matchMedia("(pointer: coarse)").matches) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); setTold(true); setTimeout(() => setTold(false), 2200); } } catch {}
  };
  return (
    <div className="page c-blue">
      <Top back="/" />
      {rival ? <Race me={mine} foe={rival} /> : (
        <div className="meet"><div className="face-off waiting" aria-hidden="true"><Flame lit /><i /><span className="blue"><Flame lit /></span></div><h1 dir="ltr">{right(mine)}<small>/{room.n}</small></h1><p>أرسل الرابط، والسباق يبدأ أول ما يخلّص صاحبك</p></div>
      )}
      <div className="row mid"><button className="btn c-green" onClick={() => void share()}><Icon name={told ? "check" : "send"} size={22} />{told ? "نُسخ الرابط" : rival ? "أرسله لغيره" : "أرسل التحدي"}</button><button className="btn ghost" onClick={fresh}>تحدٍّ جديد</button></div>
      {rivals.length > 1 ? <ol className="ranks" aria-label="الترتيب">{runs.map((r, i) => { const k = rivals.indexOf(r); return <li key={i}><button type="button" className={r.me ? "own" : ""} disabled={r.me} aria-pressed={r === rival} onClick={() => { setFoe(k); scrollTo({ top: 0, behavior: "smooth" }); }}><b>{i + 1}</b><bdi>{r.me ? "أنت" : r.name}</bdi><span dir="ltr">{right(r)}/{room.n}</span><small dir="ltr">{clock(r.time)}</small></button></li>; })}</ol> : null}
      <p className="after"><Link className="textlink" href={`/result/${room.id}`}>راجع أسئلتك</Link></p>
    </div>
  );
}
