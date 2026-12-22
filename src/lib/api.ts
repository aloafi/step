"use client";
import { useCallback, useEffect, useState } from "react";
import { SUPABASE_KEY, SUPABASE_URL } from "./config";
import type { Dashboard } from "./types";

export async function rpc<T>(fn: string, body: object = {}, token?: string): Promise<T> {
  let last: unknown;
  for (let i = 0; i < 2; i++) {
    try {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, {
        method: "POST",
        headers: { "Content-Type": "application/json", apikey: SUPABASE_KEY, ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify(body),
      });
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

export function useLoad<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const [data, set] = useState<T | null>(null);
  const [failed, fail] = useState(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(() => { fail(false); load().then(set, () => fail(true)); }, deps);
  useEffect(run, [run]);
  return { data, failed, retry: run };
}
export const useDashboard = () => useLoad(() => student<Dashboard>("get_dashboard"));
