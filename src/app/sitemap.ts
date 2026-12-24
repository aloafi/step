import type { MetadataRoute } from "next";
import { allModels, getModel } from "@/lib/server";
import { SECTIONS } from "@/lib/types";
export const revalidate = 86400;
const at = (path: string, priority: number) => ({ url: `https://step-master.vercel.app${path}`, priority });
/** The pages worth finding from outside: sections, models, and passages with a text to read. What belongs to one student is left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const models = await Promise.all((await allModels()).map(({ id }) => getModel(id)));
  return [at("/", 1), ...SECTIONS.map((s) => at(`/s/${s.id}`, 0.9)), ...["/mock", "/repeated", "/daily", "/skills", "/rules", "/find", "/ear", "/vocab/texts", "/vocab/match"].map((p) => at(p, 0.7)),
    ...models.flatMap((m) => (m ? [at(`/m/${m.id}`, 0.8), ...m.passages.filter((p) => !p.from && (p.text?.length ?? 0) > 200).map((p) => at(`/m/${m.id}/${p.id}`, 0.6))] : []))];
}
