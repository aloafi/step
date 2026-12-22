"use client";
import { useSyncExternalStore } from "react";

/** Who is signed in on this device, as far as the page needs to know. The progress itself is opened by the device key, not by this. */
export type Me = { name: string; email: string };
let me: Me | null = null, read = false; const ears = new Set<() => void>();
export function getMe(): Me | null { if (!read && typeof window !== "undefined") { read = true; try { me = JSON.parse(localStorage.getItem("step-me") ?? "null"); } catch {} } return me; }
export function setMe(next: Me | null) { read = true; if (next?.name === me?.name && next?.email === me?.email) return; me = next; try { if (next) localStorage.setItem("step-me", JSON.stringify(next)); else localStorage.removeItem("step-me"); } catch {} ears.forEach((f) => f()); }
export const useMe = () => useSyncExternalStore((f) => { ears.add(f); return () => void ears.delete(f); }, getMe, () => null);
export const firstName = (n: string) => n.split(" ")[0];
