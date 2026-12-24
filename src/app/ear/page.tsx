import Ear from "@/components/Ear";
import { heard } from "@/lib/ear";
import { allModels, getModel } from "@/lib/server";
export const revalidate = 3600;
export const metadata = { title: "درّب أذنك، تدريب استماع ستيب", description: "قطع إنجليزية بصوت مسموع والنص مخفي: اسمع ثم أجب عن أسئلتها، تدريبًا على قسم الاستماع في اختبار STEP.", alternates: { canonical: "/ear" } };
export default async function Page() {
  return <Ear list={heard(await Promise.all((await allModels()).filter((m) => m.id[0] === "r").map((m) => getModel(m.id))))} />;
}
