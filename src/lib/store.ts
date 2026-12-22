import { createHash } from "node:crypto";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";

/** The permanent store of recordings. Reading is open, because the site is; writing goes through the "voice" function, which accepts only this deployment. */
// raise it only to record everything again on purpose, for example with a new voice
const TAKE = "1";
export const fingerprint = (voice: string, tone: string, text: string) => createHash("sha256").update([TAKE, voice, tone, text].join("\n")).digest("hex").slice(0, 40);
export type Kept = { sound: ArrayBuffer; words: string };

/** the recording, or null when it has never been made; throws when the store cannot be asked, so nobody pays because of a hiccup */
export async function kept(key: string): Promise<Kept | null> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/get_voice?p_key=${key}`, { headers: { apikey: SUPABASE_KEY }, cache: "no-store" });
  if (!r.ok) throw new Error(`get_voice ${r.status}`);
  const row = (await r.json()) as { w: string } | null; if (!row) return null;
  const f = await fetch(`${SUPABASE_URL}/storage/v1/object/public/voice/${key}.mp3`, { cache: "no-store" });
  if (f.status >= 500) throw new Error(`voice file ${f.status}`);
  if (!f.ok) { console.error("voice file missing", key, f.status); return null; } // recorded again, then whole
  return { sound: await f.arrayBuffer(), words: row.w };
}

type Note = { key: string; clip: string; chars: number; model?: string; words?: string };
async function tell(act: string, n: Note, id: string | null, body?: Uint8Array<ArrayBuffer>) {
  if (!id) throw new Error("no identity");
  const q = new URLSearchParams({ do: act, key: n.key, clip: n.clip, chars: String(n.chars), ...(n.model ? { model: n.model } : {}), ...(n.words ? { words: n.words } : {}) });
  const r = await fetch(`${SUPABASE_URL}/functions/v1/voice?${q}`, { method: "POST", headers: { "x-site-identity": id, apikey: SUPABASE_KEY, "Content-Type": "application/octet-stream" }, body, cache: "no-store" });
  if (!r.ok) throw new Error(`voice ${act} ${r.status}`);
  return (await r.json()) as { turn?: "make" | "wait" | "ready" };
}
export const claim = (n: Note, id: string | null) => tell("claim", n, id).then((r) => r.turn ?? null, (e) => { console.error(String(e)); return null; });
export const release = (n: Note, id: string | null) => tell("release", n, id).then(() => {}, () => {});
export async function keep(n: Note, id: string | null, sound: Uint8Array<ArrayBuffer>) {
  for (let i = 0; i < 3; i++) {
    try { await tell("save", n, id, sound); return; } catch (e) { console.error(String(e)); await new Promise((ok) => setTimeout(ok, 700 * (i + 1))); }
  }
}
