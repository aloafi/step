import { VocabSet } from "@/components/Vocab";
export const metadata = { title: "Synonyms" };
export default async function Page({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ mode?: string }> }) {
  const { id } = await params, { mode } = await searchParams;
  return <VocabSet key={`${id}-${mode}`} id={id} mode={mode ?? ""} />;
}
