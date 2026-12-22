import { notFound } from "next/navigation";
import Overview from "@/components/Overview";
import { getModel } from "@/lib/server";
export const revalidate = 300;
export const generateStaticParams = async () => [];
type P = { params: Promise<{ id: string }> };
export async function generateMetadata({ params }: P) { return { title: (await getModel((await params).id))?.title }; }
export default async function Page({ params }: P) {
  const model = await getModel((await params).id);
  if (!model) notFound();
  return <Overview model={model} />;
}
