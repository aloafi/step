"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { student } from "@/lib/api";
import { play, stop, useVoice, type Piece } from "@/lib/voice";
import { passageTitle, type Mode, type Passage, type Question, type Reveal, type Saved } from "@/lib/types";
import { clock, confetti, count, Failed, Icon, Loading, Rich } from "./bits";
import PassageText from "./PassageText";
import { Say } from "./Say";

type Props = { modelId: string | null; mode: Mode; passageId?: string | null; passages: Passage[]; questions: Question[]; exit: string; fresh?: boolean; tone?: string };
type Attempt = { id: string; time: number; answers: Record<string, Saved> };

export default function Player({ modelId, mode, passageId = null, passages, questions, exit, fresh = false, tone = "green" }: Props) {
  const router = useRouter();
  const exam = mode === "exam";
  const qs = useMemo(() => questions.filter((q) => (!passageId || q.p === passageId) && (!exam || (q.ok && q.type === "mcq"))), [questions, passageId, exam]);
  const [att, setAtt] = useState<Attempt | null>(null);
  const [fail, setFail] = useState(false);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [rev, setRev] = useState<Reveal | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [tab, setTab] = useState<"p" | "q">("q");
  const [sheet, setSheet] = useState<"" | "nums" | "end">("");
  const [tr, setTr] = useState(false);
  const run = useRef(0), started = useRef(Date.now()), seen = useRef("");
  const time = () => Math.round((att?.time ?? 0) + (Date.now() - started.current) / 1000);

  const begin = useCallback(() => {
    setFail(false);
    student<Attempt>("start_attempt", { p_model: modelId, p_mode: mode, p_passage: passageId, p_fresh: fresh || modelId === null })
      .then((a) => {
        setAtt(a); started.current = Date.now();
        const at = qs.findIndex((q) => !a.answers[q.id]);
        setI(at < 0 ? qs.length - 1 : at);
        if (fresh) history.replaceState(null, "", location.href.replace(/&fresh=1/, ""));
      }).catch(() => setFail(true));
  }, [modelId, mode, passageId, fresh, qs]);
  useEffect(begin, [begin]);

  const q = qs[i];
  const passage = q?.p ? passages.find((p) => p.id === q.p) ?? null : null;
  const pi = passage ? passages.indexOf(passage) : 0;
  const rich = !!passage && !!(passage.text || passage.figs.length || passage.audio);
  const answered = att ? qs.filter((x) => att.answers[x.id]).length : 0;

  const voice = useVoice(), auto = voice.auto ? voice.auto === "1" : !!q && q.id[0] === "l";
  const pieces = useMemo<Piece[]>(() => (q ? [{ key: `${q.id}.q`, text: q.text, clip: `${q.id}.q` }, ...q.opts.map((o) => ({ key: `${q.id}.${o.l}`, text: o.t, clip: `${q.id}.${o.l}` }))].map((x) => (q.id[0] === "l" ? x : { key: x.key, text: x.text })) : []), [q]);
  const saying = (part: string) => (voice.key === `${q?.id}.${part}` ? "saying" : "");
  useEffect(() => stop, []);
  // reads each question as it appears; turning the switch on also starts the one on screen
  useEffect(() => {
    stop();
    if (!q || !att || !auto || att.answers[q.id] || (rich && tab === "p" && innerWidth < 900)) return;
    const t = setTimeout(() => void play(q.id, pieces), 250); return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.id, att?.id, auto, tab]);

  // a new passage opens on its text; its later questions open on the question
  useEffect(() => {
    if (!q || !att) return;
    setRev(null); setErr(""); setTr(false); setPick(att.answers[q.id]?.o ?? null);
    const key = q.p ?? "";
    setTab(rich && seen.current !== key ? "p" : "q"); seen.current = key;
    scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.id, att?.id]);

  const finish = useCallback(async () => {
    if (!att) return;
    setBusy(true); setErr("");
    try { await student("finish_attempt", { p_attempt: att.id, p_time: time() }); router.replace(`/result/${att.id}`); }
    catch { setBusy(false); setErr("لم يُحفظ الاختبار"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [att, router]);

  const note = (id: string, s: Saved | null) => setAtt((a) => { if (!a) return a; const answers = { ...a.answers }; if (s) answers[id] = s; else delete answers[id]; return { ...a, answers }; });

  const choose = async (l: string) => {
    if (!att || !q || rev || busy) return;
    if (!exam) return setPick(l);
    const before = att.answers[q.id] ?? null;
    setPick(l); note(q.id, { o: l }); setErr("");
    try { await student("answer", { p_attempt: att.id, p_question: q.id, p_option: l, p_time: time() }); }
    catch { note(q.id, before); setPick(before?.o ?? null); setErr("لم تُحفظ الإجابة، اختر مرة أخرى"); }
  };

  const check = async (known?: boolean) => {
    if (!att || !q || busy) return;
    if (q.type === "mcq" && !pick) return;
    stop(); setBusy(true); setErr("");
    try {
      const r = await student<Reveal>("answer", { p_attempt: att.id, p_question: q.id, p_option: q.type === "mcq" ? pick : null, p_known: known ?? null, p_time: time() });
      if (q.type === "mcq" || known !== undefined) { note(q.id, { o: pick, c: r.c }); run.current = r.c ? run.current + 1 : r.c === false ? 0 : run.current; if (run.current && run.current % 5 === 0) confetti(); }
      if (known !== undefined) next({ ...att.answers, [q.id]: { o: null, c: known } }); else setRev(r);
    } catch { setErr("تعذّر الاتصال، أعد المحاولة"); }
    setBusy(false);
  };
  const next = (a: Record<string, Saved> = att?.answers ?? {}) => {
    const after = qs.findIndex((x, k) => k > i && !a[x.id]), any = qs.findIndex((x) => !a[x.id]);
    const to = after >= 0 ? after : any;
    if (to < 0) void finish(); else setI(to);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!q || sheet || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input,textarea,select")) return;
      const k = e.code.startsWith("Digit") ? Number(e.code[5]) - 1 : /^Key[A-E]$/.test(e.code) ? "ABCDE".indexOf(e.code[3]) : -1;
      if (q.type === "mcq" && k >= 0 && q.opts[k]) { e.preventDefault(); void choose(q.opts[k].l); }
      else if (e.key === "Enter" && !(e.target as HTMLElement).closest("a,.say,.opts ~ *,.sheet button")) {
        e.preventDefault();
        if (exam) { if (i < qs.length - 1) setI(i + 1); else setSheet("end"); }
        else if (rev) { if (q.type === "mcq") next(); } else void check();
      } else if (exam && e.key === "ArrowLeft" && i < qs.length - 1) setI(i + 1);
      else if (exam && e.key === "ArrowRight" && i > 0) setI(i - 1);
    };
    addEventListener("keydown", h); return () => removeEventListener("keydown", h);
  });

  if (fail) return <Failed retry={begin} />;
  if (!qs.length) return <div className="empty"><strong>لا توجد أسئلة هنا</strong><Link className="btn" href={exit}>رجوع</Link></div>;
  if (!att || !q) return <Loading />;

  const state = !rev || q.type === "open" ? "" : !rev.ok ? "wait" : rev.c ? "good" : "bad";
  const right = rev?.a ? q.opts.find((o) => o.l === rev.a)?.t : null;
  return (
    <div className={`player c-${tone}`} data-tab={rich ? tab : "q"}>
      <header className="ptop">
        <Link className="icon-btn" href={exit} aria-label="خروج"><Icon name="close" /></Link>
        <div className="track" role="progressbar" aria-valuemin={0} aria-valuemax={qs.length} aria-valuenow={answered} aria-label="التقدم"><i style={{ width: `${(answered / qs.length) * 100}%` }} /></div>
        <span className="count" dir="ltr">{i + 1} / {qs.length}</span>
        {exam ? <button className="icon-btn" onClick={() => setSheet("nums")} aria-label="كل الأسئلة"><Icon name="grid" /></button> : null}
      </header>

      <main className={`pbody ${rich ? "split" : ""}`} data-tab={tab}>
        {rich && passage ? (
          <>
            <div className="tabs" role="tablist" dir="rtl"><button role="tab" aria-selected={tab === "p"} onClick={() => setTab("p")}>القطعة</button><button role="tab" aria-selected={tab === "q"} onClick={() => setTab("q")}>السؤال</button></div>
            <section className="passage-side" tabIndex={0} aria-label="القطعة"><PassageText p={passage} tone={pi} /></section>
          </>
        ) : null}
        <section className="question-side" dir="ltr">
          {err ? <div className="warn" role="alert" dir="rtl">{err}</div> : null}
          {!rich && passage && (passage.en || passage.ar) ? <span className={`chip h${pi % 8}`} dir="auto">{passageTitle(passage)}</span> : null}
          {!q.ok ? <span className="chip" dir="rtl" style={{ marginInlineStart: 8 }}>الإجابة قيد المراجعة</span> : null}
          <div className="say-row"><Say id={q.id} pieces={pieces} label="استمع" bar auto={auto} /></div>
          <h2 className={`qtext ${saying("q")}`} dir="auto"><Rich text={q.text} /></h2>
          {q.type === "mcq" ? (
            <div className="opts" role="radiogroup" aria-label="الخيارات">
              {q.opts.map((o) => (
                <button key={o.l} type="button" role="radio" aria-checked={pick === o.l} disabled={!!rev} onClick={() => void choose(o.l)}
                  className={`opt ${saying(o.l)} ${rev?.a === o.l ? "right" : rev && rev.ok && pick === o.l ? "wrong" : ""}`}><kbd>{o.l}</kbd><span dir="auto">{o.t}</span></button>
              ))}
            </div>
          ) : rev ? <div className="answer" dir="auto"><span>{rev.at}</span>{rev.at ? <Say id={`${q.id}.at`} pieces={[{ key: `${q.id}.at`, text: rev.at }]} /> : null}</div> : null}
          {q.type === "open" && rev?.src ? <p className="src-note" dir="rtl">{rev.src}</p> : null}
          {q.type === "open" && rev?.tr ? <p dir="rtl" style={{ marginTop: 14 }}>{rev.tr.join(" ")}</p> : null}
        </section>
      </main>

      <footer className={`sheet ${state}`} aria-live="polite">
        <div>
          {rich ? <button className="btn to-q" onClick={() => { setTab("q"); scrollTo({ top: 0 }); }}>إلى السؤال</button> : null}
          {state ? (
            <div className="msg">
              <strong>{state !== "wait" ? <Icon name={state === "good" ? "check" : "cross"} /> : null}{state === "good" ? "صحيح" : state === "bad" ? "الإجابة الصحيحة" : "لا توجد إجابة مؤكدة في المصدر"}</strong>
              {state === "bad" ? <p><bdi>{rev?.a}. {right}</bdi></p> : null}
              {rev?.src ? <p className="tr" dir="auto">{rev.src}</p> : rev?.ai ? <p className="tr" dir="auto"><b>شرح مولّد بالذكاء الاصطناعي: </b>{rev.ai}</p> : null}
              {rev?.tr ? (tr ? <div className="tr">{rev.tr.map((t, k) => <p key={k}>{t}</p>)}</div> : <button className="textlink" onClick={() => setTr(true)}>الترجمة</button>) : null}
            </div>
          ) : null}
          {exam ? (
            <>
              <button className="btn ghost half" disabled={i === 0} onClick={() => setI(i - 1)}>السابق</button>
              {i < qs.length - 1 ? <button className="btn half" onClick={() => setI(i + 1)}>التالي</button> : <button className="btn half" onClick={() => setSheet("end")}>إنهاء</button>}
            </>
          ) : q.type === "open" && rev ? (
            <><button className="btn ghost half" disabled={busy} onClick={() => void check(false)}>لم أعرفها</button><button className="btn c-green half" disabled={busy} onClick={() => void check(true)}>عرفتها</button></>
          ) : rev ? <button className={`btn ${state === "bad" ? "c-red" : "c-green"}`} disabled={busy} onClick={() => next()}>متابعة</button>
            : q.type === "open" ? <button className="btn" disabled={busy} onClick={() => void check()}>اعرض الإجابة</button>
            : <button className="btn" disabled={!pick || busy} onClick={() => void check()}>تحقّق</button>}
        </div>
      </footer>

      {sheet ? (
        <div className="modal" onClick={(e) => e.target === e.currentTarget && setSheet("")}>
          <div role="dialog" aria-modal="true" aria-label={sheet === "nums" ? "كل الأسئلة" : "إنهاء الاختبار"}>
            <h2>{answered === qs.length ? "أجبت عن كل الأسئلة" : `${count(qs.length - answered)} بلا إجابة`}</h2>
            <div className="nums">{qs.map((x, k) => <button key={x.id} className={`${att.answers[x.id] ? "on" : ""} ${k === i ? "now" : ""}`} aria-label={`سؤال ${k + 1}${att.answers[x.id] ? "" : "، بلا إجابة"}`} onClick={() => { setI(k); setSheet(""); }}>{k + 1}</button>)}</div>
            {err ? <div className="warn" role="alert">{err}</div> : null}
            <div className="row"><button className="btn ghost" style={{ flex: 1 }} onClick={() => setSheet("")}>العودة</button><button className="btn" style={{ flex: 1 }} disabled={busy} onClick={() => void finish()}>إنهاء الاختبار</button></div>
            <p className="note" dir="ltr">{clock(time())}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}
