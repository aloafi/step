import { notFound } from "next/navigation";
import PassagePage from "@/components/PassagePage";
import { getModel } from "@/lib/server";
export const revalidate = 300;
export const generateStaticParams = async () => [];
export default async function Page({ params }: { params: Promise<{ id: string; passage: string }> }) {
  const { id, passage } = await params;
  const model = await getModel(id), p = model?.passages.find((x) => x.id === passage);
  if (!model || !p) notFound();
  return <PassagePage model={model} passage={p} />;
}
