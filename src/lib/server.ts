import { SUPABASE_KEY, SUPABASE_URL } from "./config";
import type { Catalog, Model } from "./types";

// part of the cache key: change it after loading a new bank so no page keeps old questions
const BANK = "2026-12-22d";

async function get<T>(fn: string, query = ""): Promise<T> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}${query}`, { headers: { apikey: SUPABASE_KEY, "x-bank": BANK }, next: { revalidate: 3600, tags: ["bank"] } });
  if (!r.ok) throw new Error(`${fn}: ${r.status}`);
  return r.json();
}
export const getCatalog = () => get<Catalog>("get_catalog");
/** word list by id, for the voice */
export const getWords = () => get<Record<string, { w: string; s: string }>>("get_words");
export const getModel = (id: string) => (/^[grl]\d{2}$/.test(id) ? get<Model | null>("get_model", `?p_id=${id}`) : Promise.resolve(null));
/** every model, so its pages are ready before anyone asks for them */
export const allModels = async () => (await getCatalog()).models.map((m) => ({ id: m.id }));
