"use client";
import Link from "next/link";
import { settled, setLoose, student, useLoad } from "@/lib/api";
import type { Passage, Question } from "@/lib/types";
import { Failed, Loading, Nothing } from "./bits";
import Player from "./Player";

const KINDS = {
  mistakes: { fn: "get_mistakes", none: "لا توجد أخطاء للمراجعة", tone: "red" },
  saved: { fn: "get_saved", none: "لم تحفظ أي سؤال بعد", tone: "violet" },
  repeated: { fn: "get_repeated", none: "لا توجد أسئلة الآن", tone: "orange" },
  skill: { fn: "get_skill", none: "لا توجد أسئلة لهذه المهارة", tone: "blue" },
  quick: { fn: "get_quick", none: "لا توجد أسئلة الآن", tone: "green" },
} as const;
/** Practice sets gathered from many models: past mistakes, saved questions, the most repeated ones, or ten quick ones. */
export default function Loose({ kind, skill, rule }: { kind: keyof typeof KINDS; skill?: string; /** one rule of the skill alone */ rule?: number }) {
  const k = KINDS[kind], at = rule === undefined ? "" : `&r=${rule}`;
  const { data, failed, retry } = useLoad(() => settled().then(() => { setLoose(skill ? `/train?s=${skill}${at}` : `/${kind}`); return student<{ questions: Question[]; passages: Passage[] }>(k.fn, skill ? { p_skill: skill, p_rule: rule } : {}); }));
  if (failed) return <Failed retry={retry} />;
  if (!data) return <Loading />;
  if (!data.questions.length) return <Nothing icon={kind === "saved" ? "keep" : "check"} tone={kind === "mistakes" ? "green" : k.tone} title={k.none}>{kind === "saved" ? <p>اضغط علامة الحفظ بجانب أي سؤال ليظهر هنا</p> : null}<Link className="btn" href="/">الرئيسية</Link></Nothing>;
  return <Player modelId={null} mode="learning" passages={data.passages} questions={data.questions} exit={skill ? "/skills" : "/"} tone={k.tone} heal={kind === "mistakes"} />;
}
