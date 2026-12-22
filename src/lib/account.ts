"use client";
import { adopt, forget, getPref, rpc, secret, setPref, takePrefs } from "./api";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";
import { getMe, setMe } from "./me";

/** Accounts. Opening one goes to the `account` edge function; signing in goes straight to Supabase Auth, then `account_open` ties this device's key to the account.
 *  From then on the site works as before, with the device key alone. The session is kept only for changes to the account itself. */
type Session = { access_token: string; refresh_token: string; expires_at: number };
export class Refused extends Error { constructor(public why: "taken" | "slow" | "wrong" | "weak" | "bad" | "out" | "down") { super(why); } }

const DOOR = `${SUPABASE_URL}/functions/v1/account?forceFunctionRegion=eu-central-1`;
let awake = false;
/** starts the function while the person is still typing, so the last tap does not wait for it */
export const wake = () => { if (!awake) { awake = true; void fetch(DOOR).catch(() => {}); } };
async function door(body: object) {
  let r: Response; try { r = await fetch(DOOR, { method: "POST", body: JSON.stringify(body) }); } catch { throw new Refused("down"); }
  if (!r.ok) throw new Refused(((await r.json().catch(() => ({}))) as { why?: Refused["why"] }).why ?? "down");
}

let session: Session | null = null;
const keepSession = (s: Session | null) => { session = s; try { if (s) localStorage.setItem("step-session", JSON.stringify(s)); else localStorage.removeItem("step-session"); } catch {} };
async function auth(path: string, body: object | null, token?: string, method = "POST") {
  let r: Response; try { r = await fetch(`${SUPABASE_URL}/auth/v1/${path}`, { method, headers: { apikey: SUPABASE_KEY, "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) }, body: body ? JSON.stringify(body) : undefined }); } catch { throw new Refused("down"); }
  const j = await r.json().catch(() => ({})); if (r.ok) return j;
  throw new Refused(r.status === 429 ? "slow" : r.status >= 500 ? "down" : /weak|same/i.test(j.error_code ?? "") ? "weak" : r.status === 401 || r.status === 403 ? "out" : "wrong");
}
async function open(path: string, body: object) { const j = await auth(path, body); keepSession({ access_token: j.access_token, refresh_token: j.refresh_token, expires_at: Date.now() / 1000 + (j.expires_in ?? 3600) }); return session!.access_token; }
async function token() {
  if (!session) try { session = JSON.parse(localStorage.getItem("step-session") ?? "null"); } catch {}
  if (!session) throw new Refused("out");
  return session.expires_at - Date.now() / 1000 < 60 ? open("token?grant_type=refresh_token", { refresh_token: session.refresh_token }).catch((e) => { throw e.why === "down" ? e : new Refused("out"); }) : session.access_token;
}

export async function join(p: { name: string; email: string; password: string; site: string }) {
  const name = p.name.trim().replace(/\s+/g, " "), email = p.email.trim().toLowerCase();
  await door({ do: "join", ...p, name, email, key: secret() });
  // the account is open and this device already belongs to it; the rest needs nobody to wait
  const goal = getPref("goal"), exam = getPref("exam"); setMe({ name, email }); if (goal) setPref("goal", goal); if (exam) setPref("exam", exam); forget();
  void open("token?grant_type=password", { email, password: p.password }).catch(() => {});
  return name;
}
export async function enter(p: { email: string; password: string }) {
  const t = await open("token?grant_type=password", { email: p.email.trim().toLowerCase(), password: p.password });
  const tie = () => rpc<{ name: string; email: string; prefs: Partial<Record<"goal" | "exam", string>> }>("account_open", { p_secret: secret() }, t);
  let a; try { a = await tie().catch((e) => { if (!/linked/.test(String(e))) throw e; adopt(); return tie(); }); } catch { throw new Refused("down"); }
  setMe({ name: a.name, email: a.email }); takePrefs(a.prefs); forget(); return a.name;
}
/** this device forgets the account and starts as a new visitor; the progress stays with the account */
export async function leave() {
  const old = secret(), t = await token().catch(() => ""); await rpc("account_leave", { p_secret: old });
  if (t) void auth("logout?scope=local", null, t).catch(() => {});
  keepSession(null); setMe(null); takePrefs({}); adopt();
}
export async function rename(name: string) { const n = await rpc<string>("account_name", { p_name: name }, await token()); const me = getMe(); if (me) setMe({ ...me, name: n }); return n; }
export async function repass(old: string, next: string) {
  const me = getMe(); if (!me) throw new Refused("out"); const t = await open("token?grant_type=password", { email: me.email, password: old });
  await auth("user", { password: next }, t, "PUT"); await rpc("account_alone", { p_secret: secret() }, t); void auth("logout?scope=others", null, t).catch(() => {});
}
export async function erase(password: string) {
  const me = getMe(); if (!me) throw new Refused("out"); const t = await open("token?grant_type=password", { email: me.email, password });
  await door({ do: "delete", token: t }); keepSession(null); setMe(null); takePrefs({}); adopt();
}

// ---- what is typed
export const goodEmail = (e: string) => /^(?!.*\.\.)[^\s@,;<>"']+@[^\s@,;<>"']+\.[a-z]{2,}$/i.test(e.trim());
const HOMES = ["gmail.com", "hotmail.com", "icloud.com", "outlook.com", "yahoo.com"];
const near = (a: string, b: string) => { let row = Array.from({ length: b.length + 1 }, (_, j) => j); for (let i = 1; i <= a.length; i++) { const next = [i]; for (let j = 1; j <= b.length; j++) next[j] = Math.min(next[j - 1] + 1, row[j] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); row = next; } return row[b.length]; };
/** endings to finish an address with one tap, or the right one for a slip such as gmial.com */
export function endings(e: string): string[] {
  const at = e.indexOf("@"), who = at < 0 ? e.trim() : e.slice(0, at); if (who.length < 2 || /\s/.test(who)) return []; const rest = at < 0 ? "" : e.slice(at + 1).toLowerCase();
  if (HOMES.includes(rest)) return []; const starts = HOMES.filter((h) => h.startsWith(rest)); if (starts.length) return starts.slice(0, 3);
  return rest.length > 4 ? HOMES.filter((h) => near(rest, h) <= 2).slice(0, 1) : [];
}
/** how strong a password is, 0..1; under .2 it is not accepted */
export function strength(p: string) {
  if (!p) return 0; if (p.length < 8) return Math.min(0.18, p.length * 0.022);
  const kinds = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z\d]/].filter((r) => r.test(p)).length, different = new Set(p).size;
  if (different < 4 || /^(?:0?123456789?0?|12345678\d*|87654321|password\d*|qwerty\w*|11223344)$/i.test(p)) return 0.1;
  return Math.min(1, 0.3 + Math.min(1, (p.length - 8) / 6) * 0.35 + (kinds - 1) * 0.12 + Math.min(1, different / 10) * 0.05);
}
