import { Suspense } from "react";
import { Loading } from "@/components/bits";
import { Words } from "@/components/Play";
import { getCatalog } from "@/lib/server";
import { SET } from "@/lib/types";
export const metadata = { title: "Synonyms" };
export const revalidate = 3600;
export const generateStaticParams = async () => [...Array.from({ length: Math.ceil((await getCatalog()).vocab / SET) }, (_, i) => ({ id: String(i + 1) })), { id: "today" }, { id: "match" }, { id: "spell" }, { id: "random" }, { id: "hard" }, { id: "mine" }];
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <Suspense fallback={<Loading />}><Words id={id} /></Suspense>;
}
