import { Suspense } from "react";
import { Loading } from "@/components/bits";
import TextWords from "@/components/TextWords";
import { allModels, getModel } from "@/lib/server";
import { textWords } from "@/lib/textwords";
export const revalidate = 3600;
export const metadata = { title: "أكثر كلمات قطع ستيب تكرارًا", description: "الكلمات الأكثر تكرارًا في قطع القراءة في اختبار STEP، مع معناها وجملة من القطع: بطاقات واختبار.", alternates: { canonical: "/vocab/texts" } };
export default async function Page() {
  const { words, texts } = textWords(await Promise.all((await allModels()).filter((m) => m.id[0] === "r").map((m) => getModel(m.id))));
  return <Suspense fallback={<Loading />}><TextWords words={words} texts={texts} /></Suspense>;
}
