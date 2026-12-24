"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { attempts, known, open, owe, paid, repay, results, save, settled, student, type Attempt } from "@/lib/api";
import { differ } from "@/lib/differ";
import { sound } from "@/lib/sound";
import { play, spot, stop, toggle, useVoice, type Piece } from "@/lib/voice";
import { lineOf } from "@/lib/ear";
import { passageLines, passagePieces } from "@/lib/spoken";
import { passageTitle, type Mode, type Passage, type Question, type Result, type Reveal, type Saved } from "@/lib/types";
import { Ai, clock, confetti, count, times, Failed, Fixed, Icon, Loading, Nothing, Rich, Why } from "./bits";
import Modal from "./Modal";
import PassageText from "./PassageText";
import Choice from "./Choice";
import { Keep } from "./Keep";
import Report from "./Report";
import { RuleButton } from "./RuleCard";
import { Say } from "./Say";
import Send from "./Send";
import Track from "./Track";
import { costs, pace } from "@/lib/pace";

const LOST = "لم تُحفظ الإجابة، اختر مرة أخرى", AWAY = "انقطع الاتصال، إجاباتك محفوظة. أعد المحاولة عند عودته";
type Props = { modelId: string | null; mode: Mode; passageId?: string | null; passages: Passage[]; questions: Question[]; exit: string; fresh?: boolean; given?: Attempt; limit?: number; onDone?: (r: Result) => void; heal?: boolean; at?: string | null; tone?: string; /** the passage is listened to and its text stays covered; in a mock exam only some are */ ear?: boolean | Set<string> };

/** where the passage and the question take turns on the screen, as in the stylesheet */
const SMALL = "(max-width: 699px), (max-width: 900px) and (max-height: 899px)";
export default function Player({ modelId, mode, passageId = null, passages, questions, exit, at: aim = null, fresh: asked = false, given, limit, onDone, heal = false, tone = "green", ear: heard = false }: Props) {
  const router = useRouter();
  const exam = mode === "exam";
  const [fresh] = useState(asked); // the address loses it once the new attempt starts
  const qs = useMemo(() => questions.filter((q) => (!passageId || q.p === passageId) && (!exam || (q.ok && q.type === "mcq"))), [questions, passageId, exam]);
  const [att, setAtt] = useState<Attempt | null>(null);
  const [fail, setFail] = useState(false);
  const [i, setI] = useState(0);
  const [pick, setPick] = useState<string | null>(null);
  const [rev, setRev] = useState<Reveal | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [away, setAway] = useState<"" | "off" | "back">(""); // answers are waiting for the connection, or have just gone out
  const [tab, setTab] = useState<"p" | "q">("q");
  const [sheet, setSheet] = useState<"" | "nums" | "end">("");
  const [tr, setTr] = useState(false);
  const [epoch, setEpoch] = useState(0); // grows when the whole attempt on screen is replaced
  const run = useRef(0), out = useRef(0), started = useRef(Date.now()), seen = useRef(""), acted = useRef(false), goal = useRef(aim), flash = useRef("");
  const server = useRef<Promise<Attempt> | null>(null), queue = useRef<Promise<unknown>>(Promise.resolve()), lost = useRef(new Set<string>()), held = useRef(new Map<string, object>()), latest = useRef(new Map<string, object>()), peeks = useRef(new Map<string, Promise<Reveal>>());
  const slot = `${modelId}|${mode}|${passageId}`;
  const now = useRef<string | undefined>(undefined);
  const time = () => Math.round((att?.time ?? 0) + (Date.now() - started.current) / 1000);

  const show = useCallback((a: Attempt) => {
    setAtt(a); setEpoch((e) => e + 1); started.current = Date.now();
    const to = goal.current ? qs.findIndex((q) => q.id === goal.current) : -1; if (to >= 0) return setI(to); // came from a search
    const at = qs.findIndex((q) => !a.answers[q.id]);
    setI(at < 0 ? qs.length - 1 : at);
  }, [qs]);
  const begin = useCallback(() => {
    if (!qs.length) return;
    setFail(false); acted.current = false;
    if (given) { server.current = Promise.resolve(given); return show(given); } // a set that came with its own attempt
    const anew = fresh || modelId === null; if (anew) attempts.delete(slot);
    // first question at once when it is certain where the student stands; the server confirms behind it
    const old = attempts.get(slot), d = known(), guess = old ?? (anew || goal.current || (d && !d.models[modelId!]?.done) ? { id: "", time: 0, answers: {} } : null);
    if (guess) show(guess);
    const asking = server.current = repay().then(() => student<Attempt>("start_attempt", { p_model: modelId, p_mode: mode, p_passage: passageId, p_fresh: anew }));
    asking.then((a) => {
      if (server.current !== asking) return;
      if (fresh && location.href.includes("&fresh=1")) history.replaceState(null, "", location.href.replace(/&fresh=1/, ""));
      const same = guess && (guess.id ? guess.id === a.id : !Object.keys(a.answers).length);
      if (guess && (same || (acted.current && !guess.id))) setAtt((x) => ({ id: a.id, time: a.time, answers: { ...a.answers, ...x?.answers } })); else show(a);
    }).catch(() => { if (server.current === asking) setFail(true); });
  }, [modelId, mode, passageId, fresh, given, qs, slot, show]);
  useEffect(() => { open.sets++; return () => void open.sets--; }, []);
  useEffect(begin, [begin]);

  useEffect(() => { if (att?.id && modelId) attempts.set(slot, att); }, [att, slot, modelId]);

  const q = qs[i];
  const passage = q?.p ? passages.find((p) => p.id === q.p) ?? null : null;
  const pi = passage ? passages.indexOf(passage) : 0;
  const ear = typeof heard === "boolean" ? heard : !!q?.p && heard.has(q.p);
  // the list of a mixed paper shows its parts by colour
  const parts = given && exam ? (x: Question) => (typeof heard !== "boolean" && x.p && heard.has(x.p) ? "orange" : x.id[0] === "g" ? "green" : "blue") : null;
  const rich = !!passage && !!(passage.text || passage.figs.length || passage.audio);
  now.current = q?.id;
  const from = useRef(0), back = i < from.current; useEffect(() => { from.current = i; }, [i]);
  // "According to paragraph (3)": the passage marks that paragraph
  const cost = useMemo(() => (limit ? costs(qs, passages) : []), [limit, qs, passages]);
  const paras = useMemo(() => [...(q?.text ?? "").matchAll(/paragraphs?((?:\s*(?:and|,|&)?\s*\(?\d{1,2}\)?)+)/gi)].flatMap((m) => m[1].match(/\d+/g)!.map(Number)), [q?.text]);
  // a question about a word brings its sentence: always where the text is covered, and on a phone, where the text stands behind the question
  const told = useMemo(() => (passage?.text && q ? lineOf(q.text, passageLines(passage.text), paras) : null), [passage, q, paras]);
  const [looks, setLook] = useState(0), again = i > 0 && qs[i - 1]?.p === q?.p;
  const turn = (t: "p" | "q") => { setTab(t); if (t === "p") setLook((n) => n + 1); };
  const answered = att ? qs.filter((x) => att.answers[x.id]).length : 0;
  // A short set is not over until every question in it was answered right once: the missed ones come back at the end, only as practice. The first answer is the one that counts.
  const short = !exam && !given && !onDone && qs.length <= 12, [redo, setRedo] = useState<string[] | null>(null), shown = useRef(new Map<string, Reveal>()), early = useRef<Promise<Result | null> | null>(null), tries = useRef(new Map<string, number>());
  const owed = redo ? redo.length : short && att ? qs.filter((x) => att.answers[x.id]?.c === false && x.type === "mcq" && x.ok).length : 0;

  // options ruled out, and questions marked to come back to; both live as long as the attempt is open
  const [ruled, setRuled] = useState<Record<string, string>>({}), [flags, setFlags] = useState<Set<string>>(new Set()), [nudge, setNudge] = useState(false);
  const strike = (id: string, l: string, on: boolean) => { setRuled((r) => ({ ...r, [id]: on ? (r[id] ?? "") + l : (r[id] ?? "").replace(l, "") })); if (on) { setNudge(false); try { localStorage.setItem("step-rule", "1"); } catch {} } };
  // shown on a phone for the first few visits, until it is used once
  useEffect(() => { try { const n = Number(localStorage.getItem("step-rule-seen") ?? 0); if (n < 3 && !localStorage.getItem("step-rule") && matchMedia("(pointer: coarse)").matches) { setNudge(true); localStorage.setItem("step-rule-seen", String(n + 1)); } } catch {} }, []);
  useEffect(() => { if (!exam || !att?.id) return; try { const f = JSON.parse(localStorage.getItem("step-flags") ?? "null"); if (f?.id === att.id) setFlags(new Set(f.q)); } catch {} }, [exam, att?.id]);
  const mark = (id: string) => setFlags((f) => { const n = new Set(f); if (n.has(id)) n.delete(id); else n.add(id); try { localStorage.setItem("step-flags", JSON.stringify({ id: att?.id, q: [...n] })); } catch {} return n; });

  const voice = useVoice(), auto = ear ? false : voice.auto ? voice.auto === "1" : !!q && q.id[0] === "l";
  const pieces = useMemo<Piece[]>(() => (q ? [{ key: `${q.id}.q`, text: q.text, clip: `${q.id}.q` }, ...q.opts.map((o) => ({ key: `${q.id}.${o.l}`, text: o.t, clip: `${q.id}.${o.l}` }))] : []), [q]);
  const tape = useMemo(() => (ear && passage ? passagePieces(passage.id, passageLines(passage.text)) : null), [ear, passage]);
  // heard to its end (a reading that was stopped keeps its place): the way to the question calls
  const group = useRef<string | null>(null), [over, setOver] = useState<string | null>(null);
  useEffect(() => { const was = group.current; group.current = voice.group; if (ear && was && was === `p:${q?.p}` && !voice.group && !spot(was)) setOver(was); }, [voice.group, ear, q?.p]);
  useEffect(() => stop, []);
  // reads each question as it appears; turning the switch on also starts the one on screen
  useEffect(() => {
    if (!ear || voice.group !== `p:${q?.p}`) stop(); // as in the exam, the recording goes on while the questions are read
    if (!q || !att || !auto || att.answers[q.id] || (rich && tab === "p" && matchMedia(SMALL).matches)) return;
    const t = setTimeout(() => void play(q.id, pieces), 250); return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.id, epoch, auto, tab]);

  // a new passage opens on its text; its later questions open on the question. Done before the screen is drawn, so the verdict of one question never stands on the next
  useLayoutEffect(() => {
    if (!q || !att) return;
    setRev(null); setErr(flash.current); flash.current = ""; setTr(false); setPick(redo ? null : att.answers[q.id]?.o ?? null);
    const key = q.p ?? "";
    setTab(rich && seen.current !== key && q.id !== aim ? "p" : "q"); // whoever came for one question sees it first
    seen.current = key;
    scrollTo({ top: 0 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q?.id, epoch]);

  // the bar with the verdict grows over the last options; the right one moves up into view
  useEffect(() => {
    if (!rev) return;
    const t = setTimeout(() => {
      const bar = document.querySelector(".player > .sheet")?.getBoundingClientRect().height ?? 0, low = innerHeight - bar - 12;
      document.documentElement.style.setProperty("--bar", `${bar}px`); // the page leaves that much room under the options
      const el = document.querySelector(".opt.right")?.getBoundingClientRect(); if (el?.height && el.bottom > low) scrollBy({ top: el.bottom - low, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }, 60);
    return () => { clearTimeout(t); document.documentElement.style.removeProperty("--bar"); };
  }, [rev]);

  const note = useCallback((id: string, s: Saved | null) => setAtt((a) => { if (!a) return a; const answers = { ...a.answers }; if (s) answers[id] = s; else delete answers[id]; return { ...a, answers }; }), []);

  /** answers go out one after another, so a later choice never loses to an earlier one */
  const spent = useRef(time); spent.current = time;
  const send = useCallback((id: string, body: object) => {
    const p = queue.current.catch(() => {}).then(async () => student<Reveal>("answer", { p_attempt: (await server.current!).id, p_question: id, p_time: spent.current(), ...body }));
    queue.current = p; return save(p);
  }, []);
  /** Saved while the student goes on. A dropped connection only delays it: the answer stays on the screen and goes out when the line is back. Only a refusal by the server undoes it. */
  const keep = useCallback((id: string, body: object, undo: () => void) => {
    latest.current.set(id, body); held.current.delete(id);
    send(id, body).then(() => {
      if (latest.current.get(id) === body) { lost.current.delete(id); void server.current?.then((a) => paid(`${a.id}:${id}`)); }
      if (!held.current.size) { setAway((a) => (a === "off" ? "back" : a)); setErr((x) => (x === AWAY ? "" : x)); }
    }, (e: { final?: boolean }) => {
      if (latest.current.get(id) !== body) return;
      if (e.final) { undo(); lost.current.add(id); setErr(LOST); } else { held.current.set(id, body); setAway("off"); void server.current?.then((a) => owe(`${a.id}:${id}`, "answer", { p_attempt: a.id, p_question: id, p_time: spent.current(), ...body }), () => {}); }
    });
  }, [send]);
  const resend = useCallback(() => { for (const [id, body] of [...held.current]) keep(id, body, () => note(id, null)); return settled(); }, [keep, note]);
  useEffect(() => {
    if (away === "back") { const t = setTimeout(() => setAway(""), 1800); return () => clearTimeout(t); }
    if (!away) return;
    const again = () => void resend(), t = setInterval(again, 6000);
    const stay = (e: BeforeUnloadEvent) => e.preventDefault(); // closing the page now would lose them
    addEventListener("online", again); addEventListener("beforeunload", stay);
    return () => { clearInterval(t); removeEventListener("online", again); removeEventListener("beforeunload", stay); };
  }, [away, resend]);

  const finish = useCallback(async () => {
    if (!att) return;
    setBusy(true); setErr("");
    try {
      const { id } = await server.current!; await settled(); if (held.current.size) await resend();
      if (held.current.size) throw new Error(AWAY);
      const kept = await early.current; if (kept) { results.set(id, kept); attempts.set(slot, { id: "", time: 0, answers: {} }); return router.replace(`/result/${id}`); }
      const back = qs.findIndex((x) => lost.current.has(x.id));
      if (back >= 0) { lost.current.clear(); flash.current = LOST; setErr(LOST); setSheet(""); setBusy(false); setI(back); return; }
      const done = await student<Result>("finish_attempt", { p_attempt: id, p_time: time() });
      results.set(id, done); attempts.set(slot, { id: "", time: 0, answers: {} });
      if (onDone) return onDone(done);
      router.replace(`/result/${id}`);
    }
    catch { setBusy(false); setErr(held.current.size || !navigator.onLine ? AWAY : "لم يُحفظ الاختبار"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [att, router, resend]);

  // the bell of a timed exam hands the paper in
  const [late, setLate] = useState(false);
  const expire = useCallback(() => { setLate(true); setSheet("end"); void finish(); }, [finish]);

  // the result page is fetched ahead near the end
  const near = !onDone && !!att?.id && qs.length - answered <= 2;
  useEffect(() => { if (near && att?.id) router.prefetch(`/result/${att.id}`); }, [near, att?.id, router]);

  const picked = useRef(0);
  const choose = (l: string) => {
    if (!att || !q || rev || busy) return;
    acted.current = true; if (ruled[q.id]?.includes(l)) strike(q.id, l, false);
    if (!exam) {
      // a second tap on the chosen option checks it; the two taps of a nervous finger do not
      if (pick === l) { if (Date.now() - picked.current > 350) void check(); return; }
      picked.current = Date.now(); setPick(l); const id = q.id;
      if (!peeks.current.has(id)) { const p = server.current!.then((a) => student<Reveal>("peek", { p_attempt: a.id, p_question: id })); peeks.current.set(id, p); p.catch(() => peeks.current.delete(id)); }
      return;
    }
    const id = q.id, before = att.answers[id] ?? null;
    setPick(l); note(id, { o: l }); setErr("");
    keep(id, { p_option: l }, () => { note(id, before); if (now.current === id) setPick(before?.o ?? null); });
  };

  const check = async (known?: boolean) => {
    if (!att || !q || busy) return;
    if (q.type === "mcq" && !pick) return;
    if (!ear) stop(); setErr(""); acted.current = true;
    if (redo) {
      const r = shown.current.get(q.id); if (!r) return void finish();
      const c = r.a === pick; run.current = c ? run.current + 1 : 0; if (c) sound.good(run.current); else sound.bad(); try { navigator.vibrate?.(c ? 12 : [18, 50, 18]); } catch {}
      return setRev({ ...r, c });
    }
    const id = q.id, o = q.type === "mcq" ? pick : null;
    const score = (c: boolean | null | undefined) => { note(id, { o, c }); if (c === false && run.current >= 3) out.current++; run.current = c ? run.current + 1 : c === false ? 0 : run.current; if (c) sound.good(run.current); else if (c === false) sound.bad(); try { navigator.vibrate?.(c ? 12 : c === false ? [18, 50, 18] : 0); } catch {} if (run.current && run.current % 5 === 0) confetti(); };
    const behind = (body: object) => keep(id, body, () => note(id, null)); // refused by the server: unanswered again, and asked again
    if (known !== undefined) { score(known); behind({ p_known: known }); return next({ ...att.answers, [id]: { o: null, c: known } }); }
    setBusy(true);
    try {
      const ready = o ? await peeks.current.get(id)?.catch(() => null) : null;
      if (ready) { const c = ready.ok ? ready.a === o : null; score(c); shown.current.set(id, ready); setRev({ ...ready, c }); behind({ p_option: o }); }
      else { const r = await send(id, { p_option: o }); lost.current.delete(id); if (o) score(r.c); shown.current.set(id, r); setRev(r); }
    } catch { setErr("تعذّر الاتصال، أعد المحاولة"); }
    setBusy(false);
  };
  const step = (left: string[]) => { if (!left.length) return void finish(); setRedo(left); setI(qs.findIndex((x) => x.id === left[0])); setEpoch((e) => e + 1); };
  const next = (a: Record<string, Saved> = att?.answers ?? {}) => {
    if (redo) {
      const n = (tries.current.get(redo[0]) ?? 0) + 1; tries.current.set(redo[0], n);
      // missed twice more: enough for today, it waits in the list of mistakes
      return step(rev?.c || n >= 2 ? redo.slice(1) : [...redo.slice(1), redo[0]]);
    }
    const after = qs.findIndex((x, k) => k > i && !a[x.id]), any = qs.findIndex((x) => !a[x.id]);
    const to = after >= 0 ? after : any;
    if (to >= 0) return setI(to);
    const back = short ? qs.filter((x) => a[x.id]?.c === false && x.type === "mcq" && shown.current.has(x.id)).map((x) => x.id) : [];
    if (!back.length) return void finish();
    // the result is closed now, so leaving during the second round loses nothing
    early.current = (async () => { const { id } = await server.current!; await settled(); return lost.current.size || held.current.size ? null : student<Result>("finish_attempt", { p_attempt: id, p_time: time() }); })().catch(() => null);
    step(back);
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (!q || sheet || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest("input,textarea,select,.modal")) return;
      if (tape && e.key === " " && !(e.target as HTMLElement).closest("button,a")) { e.preventDefault(); return toggle(`p:${q.p}`, tape); } // the recording starts and stops as in any player
      const k = e.code.startsWith("Digit") ? Number(e.code[5]) - 1 : /^Key[A-E]$/.test(e.code) ? "ABCDE".indexOf(e.code[3]) : -1;
      if (q.type === "mcq" && k >= 0 && q.opts[k]) { e.preventDefault(); void choose(q.opts[k].l); }
      else if (e.key === "Enter" && !(e.target as HTMLElement).closest("a,.say,.rule-out,.opts ~ *,.sheet button")) {
        e.preventDefault();
        if (exam) { if (i < qs.length - 1) setI(i + 1); else setSheet("end"); }
        else if (rev) { if (q.type === "mcq") next(); } else void check();
      } else if (exam && e.key === "ArrowLeft" && i < qs.length - 1) setI(i + 1);
      else if (exam && e.key === "ArrowRight" && i > 0) setI(i - 1);
    };
    addEventListener("keydown", h); return () => removeEventListener("keydown", h);
  });

  if (fail) return <Failed retry={begin} />;
  if (!qs.length) return <Nothing icon="find" tone={tone} title="لا توجد أسئلة هنا"><Link className="btn" href={exit}>رجوع</Link></Nothing>;
  if (!att || !q) return <Loading />;

  const state = !rev || q.type === "open" ? "" : !rev.ok ? "wait" : rev.c ? "good" : "bad";
  // on a phone the passage is behind the question; this turns to it, at the sentence
  const proof = rich && rev?.clue ? <button type="button" className="rule-btn proof" onClick={() => turn("p")}><Icon name="eye" size={18} />من القطعة</button> : null;
  // two long options that part ways in a word or a comma: the place is marked in both
  const apart = rev?.ok && rev.c === false && pick && rev.a ? differ(q.opts.find((o) => o.l === pick)?.t ?? "", q.opts.find((o) => o.l === rev.a)?.t ?? "") : null;
  const right = rev?.a ? q.opts.find((o) => o.l === rev.a)?.t : null;
  return (
    <div className={`player c-${tone}`} data-tab={rich ? tab : "q"}>
      <header className="ptop">
        <Link className="icon-btn" href={exit} aria-label="خروج"><Icon name="close" /></Link>
        <Track done={answered - owed + (redo && rev?.c ? 1 : 0)} of={qs.length} run={run.current} out={out.current}>{limit ? <Pace share={() => time() / limit} cost={cost} done={answered} /> : null}</Track>
        {limit ? <Countdown left={() => limit - time()} of={limit} end={expire} /> : null}
        <span className={`count ${limit ? "slim" : ""}`} dir="ltr">{redo ? qs.length - redo.length + (rev?.c ? 1 : 0) : i + 1} / {qs.length}</span>
        {exam ? <button className="icon-btn" onClick={() => setSheet("nums")} aria-label="كل الأسئلة"><Icon name="grid" /></button> : null}
      </header>

      <main className={`pbody ${rich ? "split" : ""}`} data-tab={tab}>
        {rich && passage ? (
          <>
            <div className="tabs" role="tablist" dir="rtl"><button role="tab" aria-selected={tab === "p"} onClick={() => turn("p")}>{ear ? "الصوت" : "القطعة"}</button><button role="tab" aria-selected={tab === "q"} onClick={() => turn("q")}>السؤال</button></div>
            <section className="passage-side" tabIndex={0} aria-label="القطعة"><PassageText key={passage.id} p={passage} tone={pi} clue={rev?.clue} gist={rev?.gist} paras={paras} hold={exam ? undefined : rev ? "" : `${q.text} ${q.opts.map((o) => o.t).join(" ")}`} look={looks ? `${looks}` : again ? q.id : ""} ear={ear} /></section>
          </>
        ) : null}
        <section className="question-side" dir="ltr">
          {err ? <div className="warn" role="alert" dir="rtl">{err}</div> : null}
          <div key={q.id} className={back ? "turn back" : "turn"}>
          {!rich && passage && (passage.en || passage.ar) ? <span className={`chip h${pi % 8}`} dir="auto">{passageTitle(passage)}</span> : null}
          {!rich && passage?.scene ? <p className="scene" dir="rtl">{passage.scene}</p> : null}
          {!rich && q.id[0] === "r" && q.p && qs[i - 1]?.p !== q.p ? <small className="no-text" dir="rtl">بلا نص في الملف</small> : null}
          {!q.ok ? <span className="chip" dir="rtl" style={{ marginInlineStart: 8 }}>الإجابة قيد المراجعة</span> : null}
          {(q.n ?? 0) >= 3 ? <span className="chip often" dir="rtl">{times(q.n!)}</span> : null}
          {redo ? <span className={`chip heal firm ${rev?.c ? "ok" : ""}`} dir="rtl"><Icon name={rev?.c ? "check" : "again"} size={16} />فرصة ثانية</span> : heal ? <span className={`chip heal ${rev?.c ? "ok" : q.again ? "firm" : ""}`} dir="rtl"><Icon name={rev?.c ? "check" : q.again ? "again" : "cross"} size={16} />{rev?.c ? (q.again ? "رسخ عندك" : "تجاوزته") : q.again ? "تثبيت" : "أخطأت فيه سابقًا"}{rev?.c ? <i aria-hidden="true">{Array.from({ length: 8 }, (_, n) => <b key={n} style={{ "--a": `${n * 45}deg` } as React.CSSProperties} />)}</i> : null}</span> : null}
          <div className="say-row">{tape ? <span className="tape"><Say id={`p:${q.p}`} pieces={tape} label="استمع للقطعة" bar resume /></span> : <Say id={q.id} pieces={pieces} label="استمع" bar auto={auto} />}<Keep id={q.id} /></div>
          <h1 className="qtext" dir="auto" data-say={`${q.id}.q`}><Rich text={q.text} words signs={rev?.signs} /></h1>
          {told ? <blockquote className={`told-line ${ear ? "" : "near"}`} lang="en" dir="ltr">{told.text.slice(0, told.at)}<mark>{told.text.slice(told.at, told.at + told.len)}</mark>{told.text.slice(told.at + told.len)}</blockquote> : null}
          {q.type === "mcq" ? (
            <div className="opts" role="radiogroup" aria-label="الخيارات">
              {q.opts.map((o, k) => (
                <Choice key={o.l} label={o.l} locked={!!rev} out={!rev && !!ruled[q.id]?.includes(o.l)} onOut={(v) => strike(q.id, o.l, v)}><button type="button" role="radio" aria-checked={pick === o.l} disabled={!!rev} onClick={() => void choose(o.l)}
                  className={`opt ${nudge && k === q.opts.length - 1 && !rev ? "nudge" : ""} ${rev?.a === o.l ? "right" : rev && rev.ok && pick === o.l ? "wrong" : ""}`}><kbd>{rev?.a === o.l ? <Icon name="check" size={18} /> : rev && rev.ok && pick === o.l ? <Icon name="cross" size={18} /> : o.l}</kbd><span dir="auto" data-say={`${q.id}.${o.l}`}><Rich text={o.t} words signs={apart ? (o.l === rev?.a ? apart[1] : o.l === pick ? apart[0] : undefined) : undefined} /></span></button></Choice>
              ))}
              {nudge && !rev ? <p className="hint" dir="rtl">اسحب أي خيار لاستبعاده</p> : null}
            </div>
          ) : rev ? <div className="answer" dir="auto"><span data-say={`${q.id}.at`}><Rich text={rev.at ?? ""} words /></span>{rev.at ? <Say id={`${q.id}.at`} pieces={[{ key: `${q.id}.at`, text: rev.at }]} /> : null}</div> : null}
          {q.type === "open" && rev?.src ? <p className="src-note" dir="rtl">{rev.src}</p> : null}
          {q.type === "open" ? <Why text={rev?.ai} /> : null}
          {q.type === "open" && rev?.tr ? <p dir="rtl" style={{ marginTop: 14 }}>{rev.tr.join(" ")}{rev.trai ? <>{"\u00a0"}<Ai /></> : null}</p> : null}
          {rev && q.type === "open" ? <span className="more">{proof}<Report id={q.id} /></span> : null}
          </div>
        </section>
      </main>

      <footer className={`sheet ${state}`} aria-live="polite">
        {away ? <p className={`away ${away}`}>{away === "off" ? "انقطع الاتصال، إجاباتك محفوظة" : "وصلت إجاباتك"}</p> : null}
        <div>
          {rich ? <button className={`btn to-q ${over && over === `p:${q.p}` ? "calls" : ""}`} onClick={() => { setTab("q"); scrollTo({ top: 0 }); }}>إلى السؤال</button> : null}
          {state ? (
            <div className="msg">
              <div className="said"><strong>{state !== "wait" ? <Icon name={state === "good" ? "check" : "cross"} /> : null}{state === "good" ? <>صحيح{run.current >= 3 ? <em>{run.current} متتالية</em> : null}</> : state === "bad" ? "الإجابة الصحيحة" : "لا توجد إجابة مؤكدة في المصدر"}</strong>
              {state === "bad" ? <p className={(right?.length ?? 0) > 30 ? "sr" : undefined}><bdi>{rev?.a}. {right}</bdi></p> : null}</div>
              <Fixed was={right} now={rev?.fix} quiet={state === "bad" && !!rev?.ai} />
              {state === "bad" ? <Why text={rev?.ai} /> : null}
              {rev?.src ? <p className="tr" dir="auto">{rev.src}</p> : null}
              {rev?.tr && tr ? <div className="tr ar">{rev.tr.map((t, k) => <p key={k}>{t}{rev.trai && k === rev.tr!.length - 1 ? <>{"\u00a0"}<Ai /></> : null}</p>)}</div> : null}
              <span className="more">{proof}{exam ? null : <RuleButton key={`${q.id}-${epoch}`} skill={q.s} text={q.text} right={right} fixed={rev?.fix} why={rev?.ai} wrong={state === "bad" ? q.opts.find((o) => o.l === pick)?.t : undefined} />}{rev?.tr && !tr ? <button type="button" className="textlink" onClick={() => setTr(true)}>الترجمة</button> : null}<Report key={q.id} id={q.id} /><Send key={`s-${q.id}`} q={q} /></span>
            </div>
          ) : null}
          {exam ? (
            <>
              <button className="btn ghost half" disabled={i === 0} onClick={() => setI(i - 1)}>السابق</button>
              <button type="button" className="flag" aria-pressed={flags.has(q.id)} aria-label={flags.has(q.id) ? "أزل العلامة" : "علّم السؤال للرجوع إليه"} onClick={() => mark(q.id)}><Icon name="flag" /></button>
              {i < qs.length - 1 ? <button className="btn half" onClick={() => setI(i + 1)}>التالي</button> : <button className="btn half" onClick={() => setSheet("end")}>إنهاء</button>}
            </>
          ) : q.type === "open" && rev ? (
            <><button className="btn ghost half" disabled={busy} onClick={() => void check(false)}>لم أعرفها</button><button className="btn c-green half" disabled={busy} onClick={() => void check(true)}>عرفتها</button></>
          ) : rev ? <button className={`btn ${state === "bad" ? "c-red" : "c-green"}`} disabled={busy} aria-busy={busy} onClick={() => next()}>متابعة</button>
            : q.type === "open" ? <button className="btn" disabled={busy} aria-busy={busy} onClick={() => void check()}>اعرض الإجابة</button>
            : <button className="btn" disabled={!pick || busy} aria-busy={busy} onClick={() => void check()}>تحقّق</button>}
        </div>
      </footer>

      {sheet ? (
        <Modal label={sheet === "nums" ? "كل الأسئلة" : "إنهاء الاختبار"} close={() => setSheet("")} tone={tone} locked={late}>
            <h2>{late ? "انتهى الوقت" : answered === qs.length ? "أجبت عن كل الأسئلة" : `${count(qs.length - answered)} بلا إجابة`}</h2>
            {late ? null : <div className={`nums ${parts ? "parts" : ""}`}>{qs.map((x, k) => <button key={x.id} className={`${parts ? `c-${parts(x)}` : ""} ${att.answers[x.id] ? "on" : ""} ${k === i ? "now" : ""} ${flags.has(x.id) ? "flagged" : ""}`} aria-label={`سؤال ${k + 1}${att.answers[x.id] ? "" : "، بلا إجابة"}${flags.has(x.id) ? "، عليه علامة" : ""}`} onClick={() => { setI(k); setSheet(""); }}>{k + 1}</button>)}</div>}
            {err ? <div className="warn" role="alert">{err}</div> : null}
            <div className="row">{late ? null : <button className="btn ghost" style={{ flex: 1 }} onClick={() => setSheet("")}>العودة</button>}<button className="btn" style={{ flex: 1 }} disabled={busy} aria-busy={busy} onClick={() => void finish()}>{late ? "اعرض النتيجة" : "إنهاء الاختبار"}</button></div>
            <p className="note" dir="ltr">{clock(time())}</p>
        </Modal>
      ) : null}
    </div>
  );
}

/** A small clock that walks along the progress bar, where a steady reader would be by now. It turns orange once the answers fall behind it. */
function Pace({ share, cost, done }: { share: () => number; cost: number[]; done: number }) {
  const now = useRef(share); now.current = share; const [at, set] = useState(() => pace(cost, share()));
  useEffect(() => { const t = setInterval(() => set(pace(cost, now.current())), 2000); return () => clearInterval(t); }, [cost]);
  return <span className={`tempo ${at - done > 2 ? "late" : ""}`} style={{ insetInlineStart: `${(at / cost.length) * 100}%` }} aria-hidden="true"><Icon name="clock" size={16} /></span>;
}

/** Time left, as a small ring that empties. It turns red for the last five minutes. */
function Countdown({ left, of, end }: { left: () => number; of: number; end: () => void }) {
  const [s, set] = useState(() => left()), f = useRef({ left, end }), rung = useRef(false); f.current = { left, end };
  useEffect(() => { const tick = () => { const n = f.current.left(); set(n); if (n <= 0 && !rung.current) { rung.current = true; f.current.end(); } }; tick(); const t = setInterval(tick, 500); return () => clearInterval(t); }, []);
  const n = Math.max(0, s), m = Math.floor(n / 60);
  return <span className={`timer ${n <= 300 ? "late" : ""}`} role="timer" aria-label={`باقي ${m} دقيقة`}><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="9" pathLength={100} strokeDasharray={`${(n / of) * 100} 100`} /></svg><b dir="ltr">{clock(n)}</b></span>;
}
