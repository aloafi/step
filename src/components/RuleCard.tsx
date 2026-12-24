"use client";
import Link from "next/link";
import { useState } from "react";
import { fit, led } from "@/lib/fit";
import { SKILLS } from "@/lib/skills";
import { Icon, Why } from "./bits";
import Modal from "./Modal";

const AR = /[\u0600-\u06ff]/;
const pieces = (form: string) => form.split(/\s*([+|,?/=])\s*/).filter(Boolean), isSign = (x: string) => /^[+|,?/=]$/.test(x);
/** A pattern as pieces that drop in one after another, starting with the turn `from`. Two forms of it stay whole when the line is short: the second goes under the first. */
export function Pattern({ form, from = 0 }: { form: string; from?: number }) {
  let n = from;
  return (
    <span className="pattern" dir="ltr">
      {form.split("|").map((one, g) => <span key={g}>{pieces(one).map((x, k) => isSign(x) ? <i key={k}>{x}</i>
        : <b key={k} dir={AR.test(x) ? "rtl" : "ltr"} className={AR.test(x) ? "word" : /V\d|V-ing|^V$/.test(x) ? "v" : /^S$|^[AB]$/.test(x) ? "s" : ""} style={{ "--k": n++ } as React.CSSProperties}>{x}</b>)}</span>)}
    </span>
  );
}

/** The rule as a picture: the pieces of the pattern drop in one after another, then the example lights up. The one the question is about (`at`) stands alone, and a long list starts with four: the button brings the others. */
export function Rules({ id, at = -1, drill = false, all: whole = false }: { id: string; at?: number; /** no button for the rest */ all?: boolean; /** a rule opens questions of its own */ drill?: boolean }) {
  const [more, setMore] = useState(whole), all = SKILLS[id].rules, first = all[at] ? 1 : all.length > 5 ? 4 : all.length, list = all[at] ? [all[at], ...all.filter((_, i) => i !== at)] : all;
  let n = 0;
  return (
    <div className={`rules ${all[at] ? "sure" : ""}`}>
      {list.slice(0, more ? undefined : first).map((r, i) => {
        if (i === first) n = 0; const from = n; n += pieces(r.form).filter((x) => !isSign(x)).length;
        const body = <>
          <p>{r.when}</p>
          <Pattern form={r.form} from={from} />
          <span className="ex" dir={AR.test(r.ex) ? "rtl" : "ltr"} style={{ "--k": n + 1 } as React.CSSProperties}>{r.ex.split("*").map((x, k) => (k % 2 ? <mark key={k}>{x}</mark> : x))}</span>
        </>, nth = all.indexOf(r);
        return drill && !r.few ? <Link className="rule go" key={nth} href={`/train?s=${id}&r=${nth}`} aria-label={`تدرّب على: ${r.when}`}>{body}<Icon name="target" size={20} /></Link> : <div className="rule" key={nth}>{body}</div>;
      })}
      {!more && list.length > first ? <button type="button" className="rules-more" onClick={() => setMore(true)}>{all[at] ? "باقي القواعد" : "المزيد"} <bdi>+{list.length - first}</bdi></button> : null}
    </div>
  );
}

export default function RuleCard({ id, at, why, drill, close, children }: { id: string; at?: number; drill?: boolean; /** why this answer is right */ why?: string | null; close: () => void; children?: React.ReactNode }) {
  const s = SKILLS[id]; if (!s) return null;
  return (
    <Modal label={s.name} close={close} className="rule-card">
        <header><h2 dir="auto">{s.name}</h2><button type="button" className="icon-btn" aria-label="إغلاق" onClick={close} autoFocus><Icon name="close" /></button></header>
        <Why text={why} />
        <Rules id={id} at={at} drill={drill} />
        {children}
        <small>شرح مولّد بالذكاء الاصطناعي</small>
    </Modal>
  );
}

/** Opens the rule card of a question. After a wrong answer the button is the rule itself, when it is certain which one it is. */
export function RuleButton({ skill, text, right, wrong, fixed, why, sure = false, train = false }: { /** the written reason; after a wrong answer it stands above this button, so the button only names the topic */ why?: string | null; /** what belongs in the place of the wrong word */ fixed?: string; skill?: string | null; text: string; right?: string | null; /** the wrong option that was chosen */ wrong?: string; /** nothing at all unless the rule tells the two apart */ sure?: boolean; /** the card leads on to ten questions of the topic */ train?: boolean }) {
  const [open, setOpen] = useState(false), s = skill ? SKILLS[skill] : undefined, at = !s ? -1 : skill === "fix" ? fit(skill, text, fixed ?? "") : right ? fit(skill!, text, right, wrong) : -1, form = at < 0 ? "" : s!.rules[at].form;
  // "can / must / should" says nothing to someone who took "must" for "should"
  const tells = !!wrong && !!form && (AR.test(form) || !pieces(form).includes(wrong.trim().toLowerCase()));
  if (!s || (sure && !tells && !why)) return null;
  return (
    <>
      <button type="button" className={`rule-btn ${wrong ? "hey" : ""}`} onClick={() => setOpen(true)}><Icon name="bulb" size={18} />{tells && !why ? <><span className="sr">{s.name}: </span><Pattern form={led(form, text)} /></> : <bdi>{s.name}</bdi>}</button>
      {open ? <RuleCard id={skill!} at={at} why={wrong ? null : why} drill={train} close={() => setOpen(false)}>{train ? <Link className="btn" href={`/train?s=${skill}${at >= 0 && !s.rules[at].few ? `&r=${at}` : ""}`}>تدرّب</Link> : null}</RuleCard> : null}
    </>
  );
}
