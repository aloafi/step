import Results from "@/components/Results";
export const metadata = { title: "النتيجة", robots: { index: false } };
export const revalidate = false;
export const generateStaticParams = async () => [];
export default async function Page({ params }: { params: Promise<{ id: string }> }) { return <Results id={(await params).id} />; }
