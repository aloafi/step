"use client";
import { Fragment, useEffect, useMemo, useRef, useState } from "react";
import { passageTitle, type Passage } from "@/lib/types";
import { passageLines, passagePieces } from "@/lib/spoken";
import { useBrief } from "@/lib/brief";
import { sound } from "@/lib/sound";
import { startTrace } from "@/lib/trace";
import { lead, paceEnds, play, setPace, stop, useVoice, warm } from "@/lib/voice";
import { Ai, Gist, Icon, Rich } from "./bits";
import Known from "./Known";
import { Say } from "./Say";

export default function PassageText({ p, tone, page = false, clue, gist, paras, look, hold, ear = false }: { p: Passage; tone: number; /** the passage is what the page is about */ page?: boolean; /** the sentence that answers the question */ clue?: string; /** the same in Arabic */ gist?: string; /** the paragraphs the question names */ paras?: number[]; /** a new value brings what the question is about into view */ look?: string; /** heard, not seen: every word is a bar until the student uncovers them */ ear?: boolean; /** set when the synonyms inside the text may be opened: the text whose words stay closed */ hold?: string }) {
  const lines = useMemo(() => passageLines(p.text), [p.text]);
  const id = `p:${p.id}`, voice = useVoice(), box = useRef<HTMLElement>(null);
  const pieces = useMemo(() => passagePieces(p.id, lines), [p.id, lines]);
  useEffect(() => { if (voice.group === id) box.current?.querySelector(".saying")?.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" }); }, [voice.key, voice.group, id]);
  // the sentence that holds the answer, or else the paragraph the question names, comes into view: inside the passage's own column, or on the page of a phone
  useEffect(() => {
    if (!look && !clue) return;
    const el = box.current?.querySelector<HTMLElement>(".clue") ?? box.current?.querySelector<HTMLElement>(".pn.on"), side = el?.closest<HTMLElement>(".passage-side");
    if (!el?.offsetParent || !side) return;
    const behavior = matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", r = el.getBoundingClientRect(), s = side.getBoundingClientRect();
    if (side.scrollHeight > side.clientHeight + 4) side.scrollTo({ top: side.scrollTop + r.top - s.top - Math.max(40, (side.clientHeight - r.height) / 2.4), behavior });
    else scrollTo({ top: scrollY + r.top - Math.max(90, (innerHeight - r.height) / 3), behavior });
  }, [look, clue]);
  const [hid, setHid] = useState(ear);
  useEffect(() => { if (ear) warm(pieces[0]); }, [ear, pieces]);
  // said until it was done once
  const [asks, setAsks] = useState(""); // "gone" keeps its place, so the text does not move under the finger
  useEffect(() => { try { if (!localStorage.getItem("step-asked")) setAsks("now"); } catch {} }, []);
  // a text that opens with its own title says it once: the coloured heading above is enough for the eye, the voice still reads it
  const plain = (t?: string | null) => (t ?? "").toLowerCase().replace(/[^a-z0-9]/g, ""), twin = !!lines[0] && !!plain(p.en) && plain(lines[0].bits.join(" ")) === plain(p.en);
  const Title = page ? "h1" : "div";
  const on = voice.group === id, led = on && voice.silent, ends = paceEnds(voice.wpm);
  useEffect(() => { if (!on && !ear) setHid(false); }, [on, ear]); // covered while listening only, unless that is what the student came for
  // silent reading: the light walks over the words at a speed the student chooses
  const [read, setRead] = useState(false);
  const walk = (from = 0) => { startTrace(); setRead(false); void lead(id, pieces, from).then((end) => { if (end) { setRead(true); sound.done(); } }); };
  // text size, kept for every passage
  const [size, setSize] = useState(0);
  useEffect(() => { try { setSize(Number(localStorage.getItem("step-size")) || 0); } catch {} }, []);
  const grow = () => { const n = (size + 1) % 4; setSize(n); try { localStorage.setItem("step-size", String(n)); } catch {} };
  const ar = useBrief(p.id, box);
  // while it reads, a tap on a sentence moves the reading there; selecting text does not
  const jump = (e: React.MouseEvent) => {
    if (!on || getSelection()?.toString()) return;
    const key = (e.target as HTMLElement).closest<HTMLElement>("[data-say]")?.dataset.say, to = pieces.findIndex((x) => x.key === key);
    if (to >= 0) { if (led) walk(to); else void play(id, pieces, to); }
  };
  return (
    <>
      <Title className={`ptitle h${tone % 8}`} dir="auto">{passageTitle(p)}</Title>
      {p.from ? <p className="whence" dir="rtl">نص القطعة نفسها من <bdi>{p.from}</bdi></p> : null}
      {p.audio ? <audio controls preload="none" src={p.audio} style={{ width: "100%", marginBottom: 14 }} /> : null}
      {lines.length ? <div className={`say-row stick ${on ? "live" : ""}`}>{led ? null : <Say id={id} pieces={pieces} label="استمع للقطعة" bar resume />}
        {led ? <span className="pace"><button type="button" onClick={stop} aria-label="أوقف القراءة"><Icon name="stop" size={20} /></button><button type="button" disabled={ends[0]} onClick={() => setPace(-1)} aria-label="أبطأ">−</button><b aria-live="polite"><span key={voice.wpm}>{voice.wpm}</span><small>كلمة بالدقيقة</small></b><button type="button" disabled={ends[1]} onClick={() => setPace(1)} aria-label="أسرع">+</button></span>
          : on || hid ? null : <button type="button" className={`walk ${read ? "done" : ""}`} onClick={() => walk()} aria-label="درّب سرعة قراءتك"><Icon name={read ? "check" : "walk"} size={22} /></button>}
        {ear || (on && !led) ? <button type="button" className={`size in-ar ${!ear ? "solo" : hid ? "" : "on"}`} aria-pressed={!hid} aria-label={hid ? "أظهر النص" : "أخفِ النص واسمع فقط"} onClick={() => setHid(!hid)}><Icon name={hid ? "eye" : "veil"} size={ear ? 18 : 22} />{ear ? "النص" : null}</button> : null}
        {!hid && hold !== undefined && (p.text ?? "").trim().length > 200 ? <button type="button" className={`size in-ar ${ar.state}`} aria-pressed={ar.state === "on"} aria-label="خلاصة كل فقرة بالعربي" onPointerDown={ar.soon} onClick={ar.toggle}>بالعربي</button> : null}
        {hid ? null : <button type="button" className="size" onClick={grow} aria-label={`حجم الخط ${size + 1} من 4`}>Aa</button>}{hid ? null : on && !led ? <small dir="rtl">اضغط أي جملة لتقرأ منها</small> : ar.state === "on" ? <small dir="rtl">خلاصة كل فقرة تحتها <Ai what="خلاصة" /></small> : ar.state === "lost" ? <small dir="rtl" role="status">ما وصلت الخلاصة، اضغط مرة ثانية</small> : asks && !on && hold !== undefined ? <small dir="rtl" className={asks}>اضغط أي كلمة صعبة لمعناها</small> : null}</div> : null}
      {p.text || p.figs.length ? (
        <article className={`reading ${on ? "live" : ""} ${led ? "led" : ""} ${hid ? "hush" : ""}`} style={{ fontSize: 17 + size * 2 }} onClick={jump} lang="en" ref={box}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {p.figs.map((f) => <figure key={f.src}><img src={f.src} width={f.w} height={f.h} alt={`رسم من المصدر، صفحة ${f.page}`} /></figure>)}
          {lines.map((l, i) => {
            const inner = l.bits.map((t, k) => { const it = !!clue && t.includes(clue); return <Fragment key={k}><span data-say={`${id}.${i}.${k}`} className={`${voice.key === `${id}.${i}.${k}` ? "saying" : ""} ${it ? "clue" : ""}`}><Rich text={t} words /></span>{it ? <Gist key={clue} text={gist} /> : null}</Fragment>; });
            const line = l.head || (!i && twin) ? <h3 className={!i && twin ? "sr" : undefined}>{inner}</h3> : <p>{l.n ? <i className={`pn ${paras?.includes(l.n) && lines.filter((x) => x.n === l.n).length === 1 ? "on" : ""}`} aria-label={`paragraph ${l.n}`}>{l.n}</i> : null}{inner}</p>;
            return <Fragment key={i}>{line}{ar.line(i) && !hid && !(!i && twin) ? <p className="brief" dir="rtl" lang="ar">{ar.line(i)}</p> : null}</Fragment>;
          })}
        </article>
      ) : null}
      {hold !== undefined && p.text && !hid ? <Known box={box} hold={hold} used={asks === "now" ? () => { setAsks("gone"); try { localStorage.setItem("step-asked", "1"); } catch {} } : undefined} /> : null}
    </>
  );
}
