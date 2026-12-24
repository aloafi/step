"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { owe, repay, results, setLoose, settled, student, useLoad, type Attempt } from "@/lib/api";
import { sound } from "@/lib/sound";
import { passageLines } from "@/lib/spoken";
import type { Passage, Question, Result, Reveal } from "@/lib/types";
import { Failed, Gist, Icon, Loading, Nothing, Rich } from "./bits";
import Track from "./Track";

type Round = Question & { clue: string };
const TRIES = 4;
const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The skill behind the reading section: find the sentence that holds the answer, then answer. The options appear only once the sentence is found. */
export default function Hunt() {
  const router = useRouter(), { data, failed, retry } = useLoad(() => settled().then(() => { setLoose("/find"); return student<{ questions: Round[]; passages: Passage[] }>("get_hunt"); }));
  const [i, setI] = useState(0), [miss, setMiss] = useState<string[]>([]), [found, setFound] = useState<"" | "self" | "shown">(""), [near, setNear] = useState(false), [pick, setPick] = useState<string | null>(null), [rev, setRev] = useState<Reveal | null>(null), [busy, setBusy] = useState(false), [err, setErr] = useState("");
  const [run, setRun] = useState(0), [out, setOut] = useState(0), t0 = useRef(Date.now()), attempt = useRef<Promise<Attempt> | null>(null), sent = useRef<Promise<unknown>[]>([]), text = useRef<HTMLElement>(null), ahead = useRef<Promise<Reveal | null> | null>(null);
  const start = useCallback(() => (attempt.current ??= student<Attempt>("start_attempt", { p_model: null, p_mode: "learning", p_passage: null, p_fresh: true }).catch((e) => { attempt.current = null; throw e; })), []);
  useEffect(() => { if (data?.questions.length) { t0.current = Date.now(); start().catch(() => {}); } }, [data, start]);
  const q = data?.questions[i], p = data?.passages.find((x) => x.id === q?.p), lines = useMemo(() => passageLines(p?.text ?? null), [p?.text]);
  const spent = () => Math.round((Date.now() - t0.current) / 1000);

  // the found sentence stands in the free space between the question and the options
  useEffect(() => { if (!found) return; const t = setTimeout(() => { const el = text.current?.querySelector(".clue"), top = document.querySelector(".hunt-q")?.getBoundingClientRect().bottom ?? 0, low = document.querySelector(".hunt-sheet")?.getBoundingClientRect().height ?? 0; if (!el) return; const r = el.getBoundingClientRect(), room = innerHeight - low - top; scrollTo({ top: scrollY + r.top - top - Math.max(16, (room - r.height) / 2), behavior: calm() ? "auto" : "smooth" }); }, 60); return () => clearTimeout(t); }, [found]);

  if (failed) return <Failed retry={retry} />;
  if (!data) return <Loading />;
  if (!q || !p) return <Nothing icon="find" tone="blue" title="لا توجد أسئلة الآن"><Link className="btn" href="/s/reading">رجوع</Link></Nothing>;

  const reach = (how: "self" | "shown") => {
    setFound(how); const id = q.id; ahead.current = start().then((a) => student<Reveal>("peek", { p_attempt: a.id, p_question: id })).catch(() => null);
  };
  const tap = (key: string, bit: string) => {
    if (found || miss.includes(key)) return;
    if (bit.includes(q.clue)) { sound.good(miss.length ? 1 : run + 1); try { navigator.vibrate?.(12); } catch {} return reach("self"); }
    const n = [...miss, key]; setMiss(n); sound.bad(); try { navigator.vibrate?.([18, 50, 18]); } catch {}
    if (n.length >= TRIES) reach("shown"); else if (n.length >= 2) setNear(true);
  };
  const answer = async (l: string) => {
    if (pick || busy) return; setPick(l); setBusy(true); setErr("");
    const id = q.id, body = (a: Attempt) => ({ p_attempt: a.id, p_question: id, p_option: l, p_time: spent() }), send = () => start().then((a) => student<Reveal>("answer", body(a)));
    // a dropped connection only delays the answer; it goes out before the result is asked for
    const late = (e: { final?: boolean }) => { if (e.final) setErr("لم تُحفظ الإجابة السابقة"); else void start().then((a) => owe(`${a.id}:${id}`, "answer", body(a)), () => {}); };
    try {
      const known = await ahead.current; let r = known; const p = send(); sent.current.push(p.catch(() => {})); if (!r) r = await p; else p.catch(late);
      const c = r.ok ? r.a === l : null; setRev({ ...r, c });
      if (c) { sound.good(run + 1); setRun(run + 1); } else { sound.bad(); if (run >= 3) setOut(out + 1); setRun(0); }
    } catch { setPick(null); setErr("تعذّر الاتصال، أعد المحاولة"); }
    setBusy(false);
  };
  const next = async () => {
    if (i < data.questions.length - 1) { setI(i + 1); setMiss([]); setFound(""); setNear(false); setPick(null); setRev(null); setErr(""); scrollTo({ top: 0 }); return; }
    setBusy(true);
    try { await Promise.all(sent.current); await repay(); const a = await start(), done = await student<Result>("finish_attempt", { p_attempt: a.id, p_time: spent() }); results.set(a.id, done); router.replace(`/result/${a.id}`); }
    catch { setBusy(false); setErr("تعذّر الاتصال، أعد المحاولة"); }
  };

  const home = lines.findIndex((l) => l.bits.some((b) => b.includes(q.clue))), state = rev ? (rev.c ? "good" : "bad") : "";
  return (
    <div className={`player c-blue hunt ${found ? "found" : ""}`}>
      <header className="ptop">
        <Link className="icon-btn" href="/s/reading" aria-label="خروج"><Icon name="close" /></Link>
        <Track done={i + (rev ? 1 : 0)} of={data.questions.length} run={run} out={out} />
        <span className="count" dir="ltr">{i + 1} / {data.questions.length}</span>
      </header>
      <div className="hunt-q" key={q.id}><h1 dir="ltr"><Rich text={q.text} /></h1>
        {found ? null : <p><span>اضغط الجملة التي فيها الجواب</span><button type="button" onClick={() => (near ? reach("shown") : setNear(true))} aria-label={near ? "أرني الجملة" : "تلميح"}><Icon name={near ? "eye" : "bulb"} size={20} /></button></p>}</div>
      <main className="hunt-text"><article key={p.id} className={`reading ${near && !found ? "near" : ""}`} lang="en" ref={text}>
        {lines.map((l, a) => {
          if (l.head) return <h3 key={a}><Rich text={l.bits.join("")} /></h3>;
          return <p key={a} className={a === home ? "home" : ""}>{l.n ? <i className="pn">{l.n}</i> : null}{l.bits.map((b, k) => { const key = `${a}.${k}`, it = b.includes(q.clue);
            return <Fragment key={k}><span role="button" tabIndex={found ? -1 : 0} className={`${found && it ? "clue" : ""} ${miss.includes(key) ? "no" : ""}`} onClick={() => tap(key, b)} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); tap(key, b); } }}><Rich text={b} /></span>{it && rev ? <Gist text={rev.gist} /> : null}</Fragment>; })}</p>;
        })}
      </article></main>
      {found ? (
        <footer className={`sheet hunt-sheet ${state}`} aria-live="polite"><div>
          {err ? <div className="warn" role="alert">{err}</div> : null}
          <div className="opts" role="radiogroup" aria-label="الخيارات">{q.opts.map((o) => <button key={o.l} type="button" role="radio" aria-checked={pick === o.l} disabled={!!pick} onClick={() => void answer(o.l)} className={`opt ${rev?.a === o.l ? "right" : rev && pick === o.l ? "wrong" : ""}`}><kbd>{rev?.a === o.l ? <Icon name="check" size={18} /> : rev && pick === o.l ? <Icon name="cross" size={18} /> : o.l}</kbd><span dir="auto"><Rich text={o.t} /></span></button>)}</div>
          {rev ? <button className={`btn ${state === "bad" ? "c-red" : "c-green"}`} disabled={busy} aria-busy={busy} onClick={() => void next()}>متابعة</button> : null}
        </div></footer>
      ) : err ? <footer className="sheet"><div><div className="warn" role="alert">{err}</div></div></footer> : null}
    </div>
  );
}
