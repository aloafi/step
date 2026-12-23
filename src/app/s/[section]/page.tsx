import { notFound } from "next/navigation";
import Section from "@/components/Section";
import { VocabHome } from "@/components/Vocab";
import { getCatalog, getTop } from "@/lib/server";
import { SECTIONS } from "@/lib/types";
export const revalidate = 3600;
export const generateStaticParams = () => SECTIONS.map((s) => ({ section: s.id }));
const ABOUT: Record<string, { title: string; description: string }> = {
  reading: { title: "نماذج القراءة في ستيب Reading", description: "قطع القراءة في اختبار STEP مع أسئلتها، وجملة الدليل من القطعة وترجمتها." },
  grammar: { title: "نماذج القواعد في ستيب Grammar", description: "أسئلة القواعد في اختبار STEP، ومع كل سؤال القاعدة وسبب الإجابة." },
  listening: { title: "أسئلة الاستماع في ستيب Listening", description: "أسئلة قسم الاستماع في اختبار STEP." },
  vocabulary: { title: "مرادفات ستيب Synonyms", description: "المرادفات المتكررة في اختبار STEP: بطاقات واختبار ومطابقة وكتابة." },
};
type P = { params: Promise<{ section: string }> };
export async function generateMetadata({ params }: P) { const { section } = await params; return { ...ABOUT[section], alternates: { canonical: `/s/${section}` } }; }
export default async function Page({ params }: P) {
  const { section } = await params;
  const s = SECTIONS.find((x) => x.id === section);
  if (!s) notFound();
  if (s.id === "vocabulary") return <VocabHome />;
  return <Section id={s.id} models={(await getCatalog()).models.filter((m) => m.section === s.id)} top={s.id === "reading" ? await getTop() : undefined} />;
}
