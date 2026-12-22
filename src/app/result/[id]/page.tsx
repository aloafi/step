import Results from "@/components/Results";
import { allModels } from "@/lib/server";
export const metadata = { title: "النتيجة", robots: { index: false } };
export const revalidate = 86400;
export const generateStaticParams = async () => [];
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Results id={(await params).id} order={(await allModels()).map((m) => m.id)} />; }
