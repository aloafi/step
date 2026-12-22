import { notFound } from "next/navigation";
import Player from "@/components/Player";
import { getModel } from "@/lib/server";
import { SECTIONS } from "@/lib/types";
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mode?: string; p?: string; fresh?: string }> }) {
  const { id } = await params, { mode, p, fresh } = await searchParams;
  const model = await getModel(id);
  if (!model || (p && !model.passages.some((x) => x.id === p))) notFound();
  return <Player key={`${mode}-${p}-${fresh}`} modelId={id} mode={mode === "exam" ? "exam" : "learning"} passageId={p ?? null} passages={model.passages} questions={model.questions} exit={`/m/${id}`} fresh={fresh === "1"} tone={SECTIONS.find((s) => s.id === model.section)!.color} />;
}
