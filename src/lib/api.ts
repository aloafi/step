"use client";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";
import { getMe, setMe } from "./me";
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

const random = () => Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, "0")).join("");
let memory = "";
/** anonymous student key: created once per browser, never shown, stored hashed on the server */
export function secret(): string {
  if (memory) return memory;
  try { memory = localStorage.getItem("step-key") ?? ""; } catch {}
  if (memory.length < 32) {
    memory = random();
    try { localStorage.setItem("step-key", memory); } catch {}
  }
  return memory;
}

export const student = <T,>(fn: string, body: object = {}) => rpc<T>(fn, { p_secret: secret(), ...body });

/** takes over the progress of another browser */
export function adopt(key: string = random()) { memory = key; try { localStorage.setItem("step-key", key); } catch {} forget(); }
/** Another student, or the same one with more behind them: everything this tab knew is asked for again. */
let age = 0; const agers = new Set<() => void>();
export function forget() { board = null; words = null; mine = null; kept = null; attempts.clear(); results.clear(); try { localStorage.removeItem("step-dash"); localStorage.removeItem("step-words"); localStorage.removeItem("step-own"); } catch {} age++; agers.forEach((f) => f()); }
const useAge = () => useSyncExternalStore((f) => { agers.add(f); return () => void agers.delete(f); }, () => age, () => 0);

/** The goal and the exam day: kept on the device, and with the account when there is one. */
export type Pref = "goal" | "exam";
export const getPref = (k: Pref) => { try { return localStorage.getItem(`step-${k}`) ?? ""; } catch { return ""; } };
const local = (k: Pref, v: string) => { try { if (v) localStorage.setItem(`step-${k}`, v); else localStorage.removeItem(`step-${k}`); } catch {} };
export function setPref(k: Pref, v: string) { local(k, v); if (getMe()) void save(student("set_pref", { p_key: k, p_value: v || null })).catch(() => {}); }
const prefEars = new Set<() => void>();
export function takePrefs(p: Partial<Record<Pref, string>>) { let moved = false; for (const k of ["goal", "exam"] as const) if ((p[k] ?? "") !== getPref(k)) { local(k, p[k] ?? ""); moved = true; } if (moved) prefEars.forEach((f) => f()); }
export const usePref = (k: Pref) => useSyncExternalStore((f) => { prefEars.add(f); return () => void prefEars.delete(f); }, () => getPref(k), () => "");

/** Writes that are still on their way. Anything that reads progress waits for them first. */
const pending = new Set<Promise<unknown>>();
export function save<T>(p: Promise<T>): Promise<T> { pending.add(p); const off = () => void pending.delete(p); p.then(off, off); return p; }
/** what a lost connection left behind goes first, unless a set is being solved: the player sends its own */
export const settled = async () => { if (!open.sets) await repay(); return Promise.allSettled([...pending]); };

/** What could not leave the device: answers, ratings, saved questions. It is written down, so closing the page does not lose it, and goes out the next time the site is open and connected. */
type Owed = [key: string, fn: string, body: object];
const owedKey = "step-owed";
const debts = (): Owed[] => { try { return JSON.parse(localStorage.getItem(owedKey) ?? "[]"); } catch { return []; } };
const book = (d: Owed[]) => { try { if (d.length) localStorage.setItem(owedKey, JSON.stringify(d)); else localStorage.removeItem(owedKey); } catch {} };
export const paid = (key: string) => { const d = debts(); if (d.length) book(d.filter((x) => x[0] !== key)); };
export const owe = (...x: Owed) => { paid(x[0]); book([...debts(), x]); };
let paying: Promise<void> | null = null;
/** how many sets are being solved in this tab */
export const open = { sets: 0 };
export function repay(): Promise<void> {
  if (!debts().length) return Promise.resolve();
  return (paying ??= save((async () => {
    for (const [key, fn, body] of debts()) {
      if (!debts().some((x) => x[0] === key)) continue; // done again meanwhile
      try { await student(fn, body); paid(key); }
      catch (e) { if (!(e as { final?: boolean }).final) return; paid(key); } // refused for good, such as an answer to a closed set
    }
  })()).finally(() => { paying = null; }));
}
/** a small write that is never lost; it fails only when the server refuses it */
const sure = (key: string, fn: string, body: object) => save(student(fn, body)).then(() => paid(key), (e: { final?: boolean }) => { if (e.final) throw e; owe(key, fn, body); });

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
/** progress as this device last saw it today */
const stored = (): Dashboard | null => { try { const old = JSON.parse(localStorage.getItem("step-dash") ?? "null"); return old?.day === day() ? old.d : null; } catch { return null; } };
export const known = () => board ?? stored();
/** The last known progress at once, then the fresh one. */
export function useDashboard() {
  const [data, set] = useState<Dashboard | null>(board), turn = useAge();
  useEffect(() => {
    if (turn) set(board);
    let on = true, again: ReturnType<typeof setTimeout> | undefined;
    if (!board) { const old = stored(); if (old) set(old); }
    const run = () => void settled().then(() => student<Dashboard>("get_dashboard")).then((d) => {
      if (age !== turn) return; // asked for before the student changed
      learn(d); try { localStorage.setItem("step-dash", JSON.stringify({ day: day(), d })); } catch {}
      if (on) set(d);
    }).catch(() => { if (on) again = setTimeout(run, 5000); });
    run(); return () => { on = false; clearTimeout(again); };
  }, [turn]);
  return { data };
}

function learn(d: Dashboard) {
  // the account may have been renamed, closed or signed out from another device
  if (d.me) { setMe({ name: d.me.name, email: getMe()?.email ?? "" }); takePrefs(d.me.prefs); } else if (d.me === null && getMe()) setMe(null);
  board = d; kept = new Set(d.saved ?? []); tell(); }

// ---- saved questions: shown at once, stored behind
let kept: Set<string> | null = null, asking = false;
const ears = new Set<() => void>(), tell = () => ears.forEach((f) => f());
const listen = (f: () => void) => {
  ears.add(f);
  if (!kept && !asking) { asking = true; const mine = age; void student<Dashboard>("get_dashboard").then((d) => { if (mine === age) learn(d); }).catch(() => {}).finally(() => { asking = false; }); }
  return () => { ears.delete(f); };
};
export const useKept = (id: string) => useSyncExternalStore(listen, () => !!kept?.has(id), () => false);
export function keep(id: string, on: boolean) {
  const put = (v: boolean) => { kept = new Set(kept ?? []); if (v) kept.add(id); else kept.delete(id); if (board) board = { ...board, saved: [...kept] }; tell(); };
  put(on); void sure(`s:${id}`, "set_saved", { p_question: id, p_on: on }).catch(() => put(!on));
}
/** the practice set played last, so its result can offer another round */
let loose = "";
export const setLoose = (path: string) => { loose = path; try { sessionStorage.setItem("step-loose", path); } catch {} };
/** also after a full page load, which a new version of the site brings between two pages */
export const lastLoose = () => { if (!loose) try { loose = sessionStorage.getItem("step-loose") ?? ""; } catch {} return loose || "/mistakes"; };

export type Attempt = { id: string; time: number; answers: Record<string, Saved> };
/** open attempts by model, mode and passage */
export const attempts = new Map<string, Attempt>();
/** results by attempt: finishing one already returns them */
export const results = new Map<string, Result>();

let words: Word[] | null = null;
export const knownWords = () => words;
// today's copy stays on the device, so the lists open at once and without a connection; the server's follows behind
let rated = 0;
const keepWords = () => { try { localStorage.setItem("step-words", JSON.stringify({ day: day(), w: words })); } catch {} };
const oldWords = (): Word[] | null => { try { const old = JSON.parse(localStorage.getItem("step-words") ?? "null"); return old?.day === day() && Array.isArray(old.w) ? old.w : null; } catch { return null; } };
export async function loadWords(): Promise<Word[]> {
  if (words) return words;
  const turn = age, n = rated, old = oldWords();
  const fresh = settled().then(() => student<Word[]>("get_vocab")).then((w) => { if (turn === age && n === rated) { words = w; keepWords(); } return w; });
  if (!old) return fresh;
  words = old; fresh.catch(() => {}); return old;
}
// ---- words the student kept while reading a passage; what they mean is looked up on the device
type Mine = { w: string; ex: string | null; lvl: number; x: number; d: number | null };
const OWN = "my:";
let mine: Mine[] | null = null;
export async function loadMine(): Promise<Word[]> {
  const [list, { look }] = await Promise.all([mine ?? settled().then(() => student<Mine[]>("get_my_words")), import("./gloss")]); mine = list; owns(list.length > 0);
  return list.flatMap((m) => { const ar = look(m.w)?.ar; return ar ? [{ id: OWN + m.w, w: m.w, s: ar, ar: null, ai: true, ex: m.ex, lvl: m.lvl, x: m.x, seen: m.d !== null, d: m.d }] : []; });
}
// whether this device knows of any, so that the words of the day ask for them only when there are some
const owns = (yes: boolean) => { try { if (yes) localStorage.setItem("step-own", "1"); else localStorage.removeItem("step-own"); } catch {} };
export const hasOwn = () => { try { return !!localStorage.getItem("step-own"); } catch { return false; } };
/** the synonyms, and with them the words the student kept */
export const loadDaily = async (): Promise<Word[]> => (await Promise.all([hasOwn() ? loadMine().catch(() => []) : [], loadWords()])).flat();
export function keepWord(word: string, on: boolean, example = "") {
  if (on) owns(true);
  if (mine) mine = on ? [{ w: word, ex: example || null, lvl: 0, x: 0, d: null }, ...mine.filter((m) => m.w !== word)] : mine.filter((m) => m.w !== word);
  return sure(`k:${word}`, "keep_word", { p_word: word, p_on: on, p_example: example.slice(0, 320) });
}
/** same rule as the database */
export function rateWord(w: Word, ok: boolean) {
  if (w.id.startsWith(OWN)) {
    mine = mine?.map((m) => (OWN + m.w === w.id ? { ...m, lvl: ok ? Math.min(5, m.lvl + 1) : 0, x: m.x + (ok ? 0 : 1), d: 0 } : m)) ?? null;
    return void sure(`m:${w.w}`, "rate_my_word", { p_word: w.w, p_ok: ok }).catch(() => {});
  }
  words = words?.map((x) => (x.id === w.id ? { ...x, seen: true, d: 0, lvl: ok ? (x.seen ? Math.min(5, x.lvl + 1) : 1) : 0, x: x.x + (ok ? 0 : 1) } : x)) ?? null;
  rated++; if (words) keepWords();
  void sure(`v:${w.id}`, "rate_vocab", { p_id: w.id, p_ok: ok }).catch(() => {});
}
