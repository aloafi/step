import { notFound } from "next/navigation";
import Section from "@/components/Section";
import { VocabHome } from "@/components/Vocab";
import { getCatalog, getTop } from "@/lib/server";
import { SECTIONS } from "@/lib/types";
export const revalidate = 3600;
export const generateStaticParams = () => SECTIONS.map((s) => ({ section: s.id }));
type P = { params: Promise<{ section: string }> };
export async function generateMetadata({ params }: P) { const { section } = await params; return { title: SECTIONS.find((s) => s.id === section)?.en }; }
export default async function Page({ params }: P) {
  const { section } = await params;
  const s = SECTIONS.find((x) => x.id === section);
  if (!s) notFound();
  if (s.id === "vocabulary") return <VocabHome />;
  return <Section id={s.id} models={(await getCatalog()).models.filter((m) => m.section === s.id)} top={s.id === "reading" ? await getTop() : undefined} />;
}
