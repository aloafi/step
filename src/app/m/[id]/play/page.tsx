import { Suspense } from "react";
import { notFound } from "next/navigation";
import { Loading } from "@/components/bits";
import { Play } from "@/components/Play";
import { allModels, getModel } from "@/lib/server";
export const revalidate = 3600;
export const generateStaticParams = allModels;
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) { const m = await getModel((await params).id); return { title: m ? `حل ${m.title}` : undefined, alternates: { canonical: `/m/${m?.id}` } }; }
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const model = await getModel((await params).id);
  if (!model) notFound();
  return <Suspense fallback={<Loading />}><Play model={model} /></Suspense>;
}
