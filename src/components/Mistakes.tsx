"use client";
import Link from "next/link";
import { settled, student, useLoad } from "@/lib/api";
import type { Passage, Question } from "@/lib/types";
import { Failed, Loading } from "./bits";
import Player from "./Player";

export default function Mistakes() {
  const { data, failed, retry } = useLoad(() => settled().then(() => student<{ questions: Question[]; passages: Passage[] }>("get_mistakes")));
  if (failed) return <Failed retry={retry} />;
  if (!data) return <Loading />;
  if (!data.questions.length) return <div className="empty"><strong>لا توجد أخطاء للمراجعة</strong><Link className="btn" href="/">الرئيسية</Link></div>;
  return <Player modelId={null} mode="learning" passages={data.passages} questions={data.questions} exit="/" tone="red" />;
}
