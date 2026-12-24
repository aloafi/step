import { notFound } from "next/navigation";
import PassagePage from "@/components/PassagePage";
import { allModels, getBrief, getModel, getTop, often } from "@/lib/server";
import { passageTitle } from "@/lib/types";
export const revalidate = 3600;
export const generateStaticParams = async () => (await Promise.all((await allModels()).map(async ({ id }) => ((await getModel(id))?.passages ?? []).map((p) => ({ id, passage: p.id }))))).flat();
export async function generateMetadata({ params }: { params: Promise<{ id: string; passage: string }> }) {
  const { id, passage } = await params, m = await getModel(id), p = m?.passages.find((x) => x.id === passage); if (!m || !p) return {};
  // people look for a passage in Arabic, so its Arabic summary speaks for it; the English opening stands in when there is none
  const text = (p.text ?? "").replace(/\s+/g, " ").trim(), told = text.length > 200 ? (await getBrief(p.id))?.filter(Boolean).slice(0, 3).join(" ") : null, about = told || (text.length > 40 ? text : p.scene ?? "");
  return { title: `${passageTitle(p)}${p.ar && p.ar !== passageTitle(p) ? ` (${p.ar})` : ""}، ${m.title}`, description: about.length > 155 ? `${about.slice(0, 150).replace(/\s\S*$/, "")}…` : about || undefined, alternates: { canonical: `/m/${id}/${p.id}` } };
}
export default async function Page({ params }: { params: Promise<{ id: string; passage: string }> }) {
  const { id, passage } = await params;
  const model = await getModel(id), p = model?.passages.find((x) => x.id === passage);
  if (!model || !p) notFound();
  return <PassagePage model={id} passage={p} tone={model.passages.indexOf(p)} often={model.section === "reading" ? often(await getTop(), p) : undefined} stems={model.questions.filter((q) => q.p === p.id).map((q) => ({ id: q.id, text: q.text }))} />;
}
