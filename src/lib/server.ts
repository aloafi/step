import { SUPABASE_KEY, SUPABASE_URL } from "./config";
import type { Catalog, Model } from "./types";

async function get<T>(fn: string, query = ""): Promise<T> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}${query}`, { headers: { apikey: SUPABASE_KEY }, next: { revalidate: 300, tags: ["bank"] } });
  if (!r.ok) throw new Error(`${fn}: ${r.status}`);
  return r.json();
}
export const getCatalog = () => get<Catalog>("get_catalog");
export const getModel = (id: string) => (/^[grl]\d{2}$/.test(id) ? get<Model | null>("get_model", `?p_id=${id}`) : Promise.resolve(null));
