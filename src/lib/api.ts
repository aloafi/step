"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";
import type { Dashboard, Result, Saved, Word } from "./types";

/** A plain form post with the public key in the address: the browser sends it without asking the server for permission first, one trip instead of two. */
const form = (body: object) => new URLSearchParams(Object.entries(body).flatMap(([k, v]) => (v === null || v === undefined ? [] : [[k, String(v)]])));

export async function rpc<T>(fn: string, body: object = {}, token?: string): Promise<T> {
  let last: unknown;
  for (let i = 0; i < 2; i++) {
    try {
      const r = token
        ? await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, Authorization: `Bearer ${token}` }, body: JSON.stringify(body) })
        : await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}?apikey=${SUPABASE_KEY}`, { method: "POST", body: form(body), keepalive: true });
      const text = await r.text();
      if (r.ok) return (text ? JSON.parse(text) : null) as T;
      const e = new Error(JSON.parse(text || "{}").message ?? r.statusText) as Error & { status?: number };
      e.status = r.status;
      if (r.status < 500) throw Object.assign(e, { final: true });
      last = e;
    } catch (e) {
      if ((e as { final?: boolean }).final) throw e;
      last = e;
    }
    await new Promise((ok) => setTimeout(ok, 500));
  }
  throw last;
}

let memory = "";
/** anonymous student key: created once per browser, never shown, stored hashed on the server */
export function secret(): string {
  if (memory) return memory;
  try { memory = localStorage.getItem("step-key") ?? ""; } catch {}
  if (memory.length < 32) {
    memory = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
    try { localStorage.setItem("step-key", memory); } catch {}
  }
  return memory;
}

export const student = <T,>(fn: string, body: object = {}) => rpc<T>(fn, { p_secret: secret(), ...body });

/** takes over the progress of another browser */
export function adopt(key: string) { memory = key; try { localStorage.setItem("step-key", key); localStorage.removeItem("step-dash"); } catch {} }

/** Writes that are still on their way. Anything that reads progress waits for them first. */
const pending = new Set<Promise<unknown>>();
export function save<T>(p: Promise<T>): Promise<T> { pending.add(p); const off = () => void pending.delete(p); p.then(off, off); return p; }
export const settled = () => Promise.allSettled([...pending]);

export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = [], known: T | null = null) {
  const [data, set] = useState<T | null>(known);
  const [failed, fail] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(() => { fail(false); load().then(set, () => fail(true)); }, deps);
  useEffect(run, [run]);
  return { data, failed, retry: run };
}

// ---- what this tab already knows, so moving between pages never starts from nothing
const day = () => new Date(Date.now() + 3 * 3600e3).toISOString().slice(0, 10); // Riyadh
let board: Dashboard | null = null;
export const known = () => board;
/** The last known progress at once, then the fresh one. */
export function useDashboard() {
  const [data, set] = useState<Dashboard | null>(board);
  useEffect(() => {
    let on = true, again: ReturnType<typeof setTimeout> | undefined;
    if (!board) try { const old = JSON.parse(localStorage.getItem("step-dash") ?? "null"); if (old?.day === day()) set(old.d); } catch {}
    const run = () => void settled().then(() => student<Dashboard>("get_dashboard")).then((d) => {
      learn(d); try { localStorage.setItem("step-dash", JSON.stringify({ day: day(), d })); } catch {}
      if (on) set(d);
    }).catch(() => { if (on) again = setTimeout(run, 5000); });
    run(); return () => { on = false; clearTimeout(again); };
  }, []);
  return { data };
}

function learn(d: Dashboard) { board = d; kept = new Set(d.saved ?? []); tell(); }

// ---- saved questions: shown at once, stored behind
let kept: Set<string> | null = null, asking = false;
const ears = new Set<() => void>(), tell = () => ears.forEach((f) => f());
const listen = (f: () => void) => {
  ears.add(f);
  if (!kept && !asking) { asking = true; void student<Dashboard>("get_dashboard").then(learn).catch(() => {}).finally(() => { asking = false; }); }
  return () => { ears.delete(f); };
};
export const useKept = (id: string) => useSyncExternalStore(listen, () => !!kept?.has(id), () => false);
export function keep(id: string, on: boolean) {
  const put = (v: boolean) => { kept = new Set(kept ?? []); if (v) kept.add(id); else kept.delete(id); if (board) board = { ...board, saved: [...kept] }; tell(); };
  put(on); void save(student("set_saved", { p_question: id, p_on: on })).catch(() => put(!on));
}
/** the practice set played last, so its result can offer another round */
let loose = "/mistakes";
export const setLoose = (path: string) => { loose = path; };
export const lastLoose = () => loose;

export type Attempt = { id: string; time: number; answers: Record<string, Saved> };
/** open attempts by model, mode and passage */
export const attempts = new Map<string, Attempt>();
/** results by attempt: finishing one already returns them */
export const results = new Map<string, Result>();

let words: Word[] | null = null;
export const knownWords = () => words;
export const loadWords = async () => (words ??= await student<Word[]>("get_vocab"));
/** same rule as the database */
export function rateWord(w: Word, ok: boolean) {
  words = words?.map((x) => (x.id === w.id ? { ...x, seen: true, d: 0, lvl: ok ? (x.seen ? Math.min(5, x.lvl + 1) : 1) : 0, x: x.x + (ok ? 0 : 1) } : x)) ?? null;
  void save(student("rate_vocab", { p_id: w.id, p_ok: ok })).catch(() => {});
}
