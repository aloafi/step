// Keeps recordings for good. Only the live site may call it: Vercel signs a short-lived identity for each deployment, and that signature is checked here, so there is no shared password to leak.
import { createRemoteJWKSet, decodeJwt, jwtVerify } from "npm:jose@5.9.6";

const OWNER = "team_OIusrzAfeVAyMclulQlLCRfx", PROJECT = "prj_w30nznUtjCzUld01lmsqALnCWLq2";
const URL_ = Deno.env.get("SUPABASE_URL")!;
const secret = () => { try { const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default; if (k) return k as string; } catch { /* older projects */ } return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!; };
const KEY = secret(), auth: Record<string, string> = KEY.startsWith("sb_") ? { apikey: KEY } : { apikey: KEY, Authorization: `Bearer ${KEY}` };
const keys = new Map<string, ReturnType<typeof createRemoteJWKSet>>();

async function fromSite(token: string | null) {
  if (!token) return false;
  try {
    const iss = String(decodeJwt(token).iss); if (!/^https:\/\/oidc\.vercel\.com(\/[\w-]+)?$/.test(iss)) return false;
    if (!keys.has(iss)) keys.set(iss, createRemoteJWKSet(new URL(`${iss}/.well-known/jwks`)));
    const { payload } = await jwtVerify(token, keys.get(iss)!, { issuer: iss });
    return payload.owner_id === OWNER && payload.project_id === PROJECT && payload.environment === "production";
  } catch (e) { console.error("identity", String(e).slice(0, 160)); return false; }
}
async function rpc(fn: string, body: object) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...auth, "Content-Type": "application/json" }, body: JSON.stringify(body) }), t = await r.text();
  if (!r.ok) throw new Error(`${fn} ${r.status} ${t.slice(0, 160)}`); return t ? JSON.parse(t) : null;
}
const say = (status: number, body: object = {}) => Response.json(body, { status });

Deno.serve(async (req) => {
  if (req.method !== "POST") return say(405);
  if (!(await fromSite(req.headers.get("x-site-identity")))) return say(401);
  const q = new URL(req.url).searchParams, key = q.get("key") ?? "", clip = q.get("clip") ?? "", chars = Number(q.get("chars")) || 0;
  if (!/^[0-9a-f]{40}$/.test(key)) return say(400);
  try {
    switch (q.get("do")) {
      case "claim": return say(200, { turn: await rpc("voice_claim", { p_key: key, p_clip: clip, p_chars: chars }) });
      case "release": await rpc("voice_release", { p_key: key }); return say(200);
      case "save": {
        const sound = new Uint8Array(await req.arrayBuffer()); if (sound.length < 200) return say(400);
        const r = await fetch(`${URL_}/storage/v1/object/voice/${key}.mp3`, { method: "POST", headers: { ...auth, "Content-Type": "audio/mpeg", "x-upsert": "true", "cache-control": "max-age=31536000" }, body: sound });
        if (!r.ok) throw new Error(`storage ${r.status} ${(await r.text()).slice(0, 160)}`);
        // only now does the site learn the recording exists
        await rpc("voice_save", { p_key: key, p_clip: clip, p_chars: chars, p_model: (q.get("model") ?? "").slice(0, 40), p_words: (q.get("words") ?? "").slice(0, 4000), p_bytes: sound.length });
        return say(200);
      }
      default: return say(400);
    }
  } catch (e) { console.error(q.get("do"), String(e)); return say(500); }
});
