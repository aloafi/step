"use client";
import Link from "next/link";
import { getPref, usePref } from "@/lib/api";
import { dayNo, wasToday } from "@/lib/trail";
import type { Dashboard } from "@/lib/types";
import { Icon } from "./bits";
import ExamDay, { left } from "./ExamDay";
import Flame from "./Flame";

const STOPS = [
  { id: "daily", name: "التحدي", icon: "grid", href: "/daily" }, null,
  { id: "words", name: "الكلمات", icon: "book", href: "/vocab/today?mode=cards" }, { id: "fix", name: "الأخطاء", icon: "again", href: "/mistakes" },
] as const;
// where each stop stands, from the right, in hundredths of the width; heights in pixels
const X = [9, 29.5, 50, 70.5, 91], Y = [44, 26, 44, 26, 44];
const WAY = "M91 44C81 44 80.5 26 70.5 26S60 44 50 44S39.5 26 29.5 26S19 44 9 44";

// The second stop looks after the balance of the exam: grammar, reading and listening in turn, a mock exam every few days once the date is near, and the summary of the rules on the last day.
const TRAIN = { quick: { id: "train", name: "التدريب", icon: "target", href: "/quick", need: 10 }, find: { id: "train", name: "القطع", icon: "find", href: "/find", need: 5 }, ear: { id: "train", name: "الاستماع", icon: "sound", href: "/ear", need: 0 }, rules: { id: "train", name: "المراجعة", icon: "book", href: "/rules", need: 0 }, mock: { id: "train", name: "محاكي", icon: "clock", href: "/mock", need: 10 } } as const;
const pickTrain = (d: Dashboard | null | undefined, exam: string) => {
  if (!d) return TRAIN.quick;
  const to = exam ? left(exam) : -1;
  if (to === 0 || to === 1) return TRAIN.rules; // nothing new on the last day
  if (d.mock === 0 || (to >= 2 && to <= 21 && (d.mock ?? 99) >= (to <= 7 ? 2 : 4))) return TRAIN.mock;
  return [TRAIN.quick, TRAIN.find, TRAIN.ear][dayNo() % 3];
};

/** Today's road: four stops to the flag of the exam day. The flame stands at the next one to do. */
export default function Road({ d }: { d: Dashboard | null | undefined }) {
  usePref("exam"); const p = d?.path, n = p?.n ?? 0, train = pickTrain(d, d ? getPref("exam") : "");
  const done = [!!d?.daily, train === TRAIN.ear ? wasToday("heard") : train === TRAIN.rules ? wasToday("rules") : n - (d?.daily ? 10 : 0) >= train.need, (p?.w ?? 0) >= 10, (p?.f ?? 0) >= 3 || (!!d && !d.mistakes && n > 0)];
  const next = done.indexOf(false), all = !!d && next < 0, count = done.filter(Boolean).length;
  return (
    <nav className={`road ${all ? "all" : ""} ${d ? "" : "wait"}`} aria-label={`طريق اليوم، ${count} من 4`}>
      <svg viewBox="0 0 100 70" preserveAspectRatio="none" aria-hidden="true"><path d={WAY} /><path d={WAY} className="gone" style={{ clipPath: `inset(-20px -20px -20px ${all ? -5 : 100 - X[Math.max(0, next)]}%)` }} /></svg>
      {STOPS.map((x) => x ?? train).map((s, i) => <Link key={s.id} href={s.href} className={`stop ${done[i] ? "ok" : i === next ? "now" : ""}`} style={{ right: `${X[i]}%`, top: Y[i], "--k": i } as React.CSSProperties} aria-label={`${s.name}${done[i] ? "، تم" : ""}`}><span><Icon name={done[i] ? "check" : s.icon} size={24} /></span><small>{s.name}</small></Link>)}
      {d && !all ? <span className="walker" aria-hidden="true" style={{ right: `${X[next]}%`, top: Y[next] }}><Flame lit /></span> : null}
      <ExamDay flag={{ right: `${X[4]}%`, top: Y[4] }} all={all} />
    </nav>
  );
}
