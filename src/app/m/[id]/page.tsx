import { notFound } from "next/navigation";
import Overview from "@/components/Overview";
import { count, passageTitle } from "@/lib/types";
import { allModels, getModel, getTop, often } from "@/lib/server";
export const revalidate = 3600;
export const generateStaticParams = allModels;
type P = { params: Promise<{ id: string }> };
const KIND: Record<string, string> = { reading: "قراءة", grammar: "قواعد", listening: "استماع" };
export async function generateMetadata({ params }: P) {
  const m = await getModel((await params).id); if (!m) return {};
  const names = m.passages.map((p) => p.en || p.ar).filter(Boolean).slice(0, 5).join("، ");
  return { title: `${m.title}، نموذج ${KIND[m.section] ?? ""} ستيب`, description: `${count(m.questions.length)} من اختبار STEP${names ? `: ${names}` : m.section === "grammar" ? "، ومع كل سؤال سبب إجابته" : ""}.`, alternates: { canonical: `/m/${m.id}` } };
}
export default async function Page({ params }: P) {
  const model = await getModel((await params).id);
  if (!model) notFound();
  // only what the page shows: the questions themselves load with the player
  const { id, section, title, questions: qs } = model, top = section === "reading" ? await getTop() : [];
  const passages = model.passages.map((p, i) => ({ id: p.id, i, name: passageTitle(p), ar: p.en && p.ar ? p.ar : null, often: often(top, p), n: qs.filter((q) => q.p === p.id).length, body: !!p.text || p.figs.length > 0, text: (p.text?.length ?? 0) > 200 || p.figs.length > 0 }))
    .filter((p) => p.n || p.body).map(({ body: _, ...p }) => p), mixed = passages.some((p) => p.text) && passages.some((p) => !p.text);
  return <Overview model={{ id, section, title, total: qs.length, mcq: qs.filter((q) => q.type === "mcq" && q.ok).length, audio: model.passages.some((p) => p.audio), passages: passages.map(({ text, ...p }) => (mixed && text ? { ...p, text } : p)) }} />;
}
