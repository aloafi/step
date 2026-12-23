import type { Metadata } from "next";
import Duel from "@/components/Duel";
import { getDuelCard } from "@/lib/server";

type Props = { params: Promise<{ code: string }> };
/** The address that is sent to a friend: a chat shows who is asking, and the page is the duel itself. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { code } = await params, c = await getDuelCard(code).catch(() => null);
  const title = c && c.host !== "ضيف" ? `${c.host} يتحداك في STEP` : "وصلك تحدٍّ في STEP", description = `${c?.n ?? 10} أسئلة، ومن يصعد أعلى يفوز`;
  return { title, description, robots: { index: false }, openGraph: { title, description, images: [{ url: "/figures/duel.jpg", width: 1200, height: 630 }] }, twitter: { card: "summary_large_image", title, description, images: ["/figures/duel.jpg"] } };
}
export default async function Page({ params }: Props) { return <Duel code={(await params).code} />; }
