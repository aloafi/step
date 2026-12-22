// Opens and deletes accounts. Sign-in itself goes straight from the browser to Supabase Auth; only what needs the server's own key happens here.
const URL_ = Deno.env.get("SUPABASE_URL")!;
const secret = () => { try { const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}").default; if (k) return k as string; } catch { /* older projects */ } return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!; };
const KEY = secret(), auth: Record<string, string> = { "Content-Type": "application/json", ...(KEY.startsWith("sb_") ? { apikey: KEY } : { apikey: KEY, Authorization: `Bearer ${KEY}` }) };

const open = { "Access-Control-Allow-Origin": "*", "Cache-Control": "no-store" };
const say = (status: number, body: object = {}) => Response.json(body, { status, headers: open });
const hex = async (t: string) => Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t))), (b) => b.toString(16).padStart(2, "0")).join("");
async function rpc(fn: string, body: object) {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, { method: "POST", headers: auth, body: JSON.stringify(body) }), t = await r.text();
  if (!r.ok) throw new Error(`${fn} ${r.status} ${t.slice(0, 160)}`); return t ? JSON.parse(t) : null;
}
const drop = (id: string) => fetch(`${URL_}/auth/v1/admin/users/${id}`, { method: "DELETE", headers: auth, body: "{}" });

async function join(req: Request, b: Record<string, unknown>) {
  const name = String(b.name ?? "").trim(), email = String(b.email ?? "").trim().toLowerCase(), password = String(b.password ?? ""), key = String(b.key ?? "");
  if (b.site) return say(200, { ok: true }); // a hidden box no person sees; whatever fills it is told all went well
  if (name.length < 2 || name.length > 30 || email.length > 120 || !/^(?!.*\.\.)[^\s@,;<>"']+@[^\s@,;<>"']+\.[a-z]{2,}$/.test(email) || password.length < 8 || new TextEncoder().encode(password).length > 72 || !/^[0-9a-f]{64}$/.test(key)) return say(400, { why: "bad" });
  const ip = req.headers.get("cf-connecting-ip") ?? (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim();
  const go = await rpc("account_ready", { p_email: email, p_who: (await hex(`${ip}|${KEY}`)).slice(0, 32), p_secret: key });
  if (go !== "ok") return say(go === "slow" ? 429 : 409, { why: go });
  // `via: site` marks the address as typed, not proven: such an account can never be an admin
  const r = await fetch(`${URL_}/auth/v1/admin/users`, { method: "POST", headers: auth, body: JSON.stringify({ email, password, email_confirm: true, user_metadata: { name }, app_metadata: { via: "site" } }) }), u = await r.json().catch(() => ({}));
  if (!r.ok || !u.id) { const why = /exist|registered/i.test(`${u.error_code} ${u.msg}`) ? "taken" : /weak|password/i.test(`${u.error_code} ${u.msg}`) ? "weak" : "down"; if (why === "down") console.error("create", r.status, String(u.msg).slice(0, 160)); return say(why === "down" ? 502 : 409, { why }); }
  try { await rpc("account_join", { p_user: u.id, p_name: name, p_secret: key }); } catch (e) { console.error(String(e)); await drop(u.id); return say(502, { why: "down" }); }
  return say(200, { ok: true });
}
async function remove(b: Record<string, unknown>) {
  const r = await fetch(`${URL_}/auth/v1/user`, { headers: { apikey: KEY, Authorization: `Bearer ${String(b.token ?? "")}` } }), u = await r.json().catch(() => ({}));
  if (!r.ok || !u.id) return say(401, { why: "out" });
  await rpc("account_drop", { p_user: u.id });
  const d = await drop(u.id); if (!d.ok) { console.error("delete", d.status); return say(502, { why: "down" }); }
  return say(200, { ok: true });
}

Deno.serve(async (req) => {
  if (req.method === "GET") return new Response(null, { status: 204, headers: open }); // wakes the function while the person is still typing
  if (req.method !== "POST") return say(405);
  try {
    const t = await req.text(); if (t.length > 4000) return say(413, { why: "bad" });
    const b = JSON.parse(t) as Record<string, unknown>;
    return b.do === "join" ? await join(req, b) : b.do === "delete" ? await remove(b) : say(400, { why: "bad" });
  } catch (e) { console.error(String(e).slice(0, 200)); return say(500, { why: "down" }); }
});
