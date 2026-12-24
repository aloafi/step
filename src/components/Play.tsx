"use client";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { SKILLS } from "@/lib/skills";
import { leave } from "@/lib/trail";
import { SECTIONS, type Model } from "@/lib/types";
import Loose from "./Loose";
import Player from "./Player";
import { VocabSet } from "./Vocab";

/** Mode and passage are read here, in the browser, so the page itself is one ready file for everybody and opens without a server trip. */
export function Play({ model }: { model: Model }) {
  const at = useSearchParams(), mode = at.get("mode") === "exam" ? "exam" : "learning", p = at.get("p"), ear = !!p && at.get("ear") === "1" && !!model.passages.find((x) => x.id === p)?.text;
  useEffect(() => { if (p) leave({ id: p, ear, next: model.passages.slice(model.passages.findIndex((x) => x.id === p) + 1).find((x) => model.questions.some((q) => q.p === x.id))?.id }); }, [model, p, ear]);
  return <Player key={`${mode}-${p}`} modelId={model.id} mode={mode} passageId={p} passages={model.passages} questions={model.questions} ear={ear} exit={ear ? "/ear" : `/m/${model.id}`} at={at.get("q")} fresh={at.get("fresh") === "1"} tone={SECTIONS.find((s) => s.id === model.section)!.color} />;
}
export function Words({ id }: { id: string }) {
  const mode = useSearchParams().get("mode") ?? "";
  return <VocabSet key={`${id}-${mode}`} id={id} mode={mode} />;
}
/** ten questions of one skill */
export function Train() {
  const from = useSearchParams(), s = from.get("s") ?? "", r = Number(from.get("r") ?? -1), rule = SKILLS[s]?.rules[r] ? r : undefined;
  return SKILLS[s] ? <Loose key={`${s}.${rule}`} kind="skill" skill={s} rule={rule} /> : <Loose kind="quick" />;
}
