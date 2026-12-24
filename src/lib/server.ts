import { SUPABASE_KEY, SUPABASE_URL } from "./config";
import type { Catalog, Model } from "./types";

// part of the cache key: change it after loading a new bank so no page keeps old questions
const BANK = "2026-12-24h";

async function get<T>(fn: string, query = ""): Promise<T> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}${query}`, { headers: { apikey: SUPABASE_KEY, "x-bank": BANK }, next: { revalidate: 3600, tags: ["bank"] } });
  if (!r.ok) throw new Error(`${fn}: ${r.status}`);
  return r.json();
}
export const getCatalog = () => get<Catalog>("get_catalog");
/** word list by id, for the voice */
export const getWords = () => get<Record<string, { w: string; s: string }>>("get_words");
export const getModel = (id: string) => (/^[grl]\d{2}$/.test(id) ? get<Model | null>("get_model", `?p_id=${id}`) : Promise.resolve(null));
/** a passage said shortly in Arabic; a page does without it when it cannot be had */
export const getBrief = (id: string) => get<(string | null)[] | null>("get_brief", `?p_id=${id}`).catch(() => null);
export const getDuelCard = (code: string) => (/^[a-z2-9]{8}$/.test(code) ? get<{ host: string; n: number } | null>("duel_card", `?p_code=${code}`) : Promise.resolve(null));
/** the reading passages that came back in the most models; the page does without them when they cannot be had */
export const getTop = () => get<{ t: string; n: number }[]>("top_passages").catch(() => []);
/** in how many models a passage came back, when that is worth knowing */
export const often = (top: { t: string; n: number }[], p: { ar: string | null; en: string | null }) => top.find((x) => x.t === (p.ar ?? p.en))?.n;
/** every model, so its pages are ready before anyone asks for them */
export const allModels = async () => (await getCatalog()).models.map((m) => ({ id: m.id }));
