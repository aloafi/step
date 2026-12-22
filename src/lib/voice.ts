"use client";
import { useSyncExternalStore } from "react";
import { spoken, stamp } from "./spoken";

/** One voice for the whole site. A piece with a clip uses the recorded voice; everything else, and any clip that fails, uses the voice built into the device. */
export type Piece = { key: string; text: string; clip?: string };
type State = { group: string | null; key: string | null; waiting: boolean; rate: number; auto: string | null };

const SILENCE = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA";
const RATES = [1, 0.75, 1.25];
const idle: State = { group: null, key: null, waiting: false, rate: 1, auto: null };
let state = idle, ready = false, turn = 0, cloud = true, misses = 0, again = 0, player: HTMLAudioElement | null = null, release: (() => void) | null = null;
const heard = new Set<() => void>(), clips = new Map<string, Promise<string>>();
let speaking: SpeechSynthesisUtterance | null = null; // Chrome forgets an utterance nobody holds

const set = (s: Partial<State>) => { state = { ...state, ...s }; heard.forEach((f) => f()); };
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };
const subscribe = (f: () => void) => {
  if (!ready) { ready = true; try { const r = Number(localStorage.getItem("step-rate")); state = { ...state, rate: RATES.includes(r) ? r : 1, auto: localStorage.getItem("step-auto") }; } catch {} cloud = document.documentElement.dataset.voice === "1"; queueMicrotask(() => heard.forEach((x) => x())); }
  heard.add(f); return () => { heard.delete(f); };
};
export const useVoice = () => useSyncExternalStore(subscribe, () => state, () => idle);

const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);

export function stop() {
  turn++; release?.(); release = null; player?.pause(); synth()?.cancel(); speaking = null;
  if (state.group) set({ group: null, key: null, waiting: false });
}
export function setRate() {
  const rate = RATES[(RATES.indexOf(state.rate) + 1) % RATES.length]; keep("step-rate", String(rate)); if (player) player.playbackRate = rate; set({ rate });
}
export function setAuto(on: boolean) { keep("step-auto", on ? "1" : "0"); set({ auto: on ? "1" : "0" }); }

function clip(p: Piece): Promise<string> {
  const url = `/api/say/${p.clip}?v=${stamp(p.text)}`; let c = clips.get(url);
  if (!c) {
    const cut = new AbortController(), t = setTimeout(() => cut.abort(), 8000);
    c = fetch(url, { signal: cut.signal }).then((r) => { if (!r.ok) throw new Error(String(r.status)); return r.blob(); }).then((b) => URL.createObjectURL(b)).finally(() => clearTimeout(t));
    c.catch(() => clips.delete(url)); clips.set(url, c);
    if (clips.size > 60) { const [old, u] = clips.entries().next().value!; clips.delete(old); u.then(URL.revokeObjectURL, () => {}); }
  }
  return c;
}
function playClip(src: string) {
  return new Promise<void>((ok, no) => {
    const a = player!; release = ok; a.onended = () => ok(); a.onerror = () => no(new Error("clip"));
    a.src = src; a.playbackRate = state.rate; a.play().catch(no);
  });
}

const good = [/natural/i, /google us english/i, /samantha/i, /ava|allison|evan|aaron/i];
function pick(lang: "en" | "ar") {
  const v = synth()!.getVoices().filter((x) => x.lang.toLowerCase().replace("_", "-").startsWith(lang));
  if (lang === "ar") return v[0];
  const us = v.filter((x) => /us/i.test(x.lang.slice(2)));
  for (const g of good) { const f = us.find((x) => g.test(x.name)); if (f) return f; }
  return us[0] ?? v[0];
}
/** short runs of one script: long utterances are cut off by some browsers */
function runs(text: string) {
  const out: { lang: "en" | "ar"; t: string }[] = [];
  for (const part of text.split(/([\u0600-\u06ff][\u0600-\u06ff\s\d.,\u060c\u061f:]*)/)) {
    const lang = /[\u0621-\u064a]/.test(part) ? "ar" : "en"; if (!/[\p{L}\d]/u.test(part)) continue;
    for (const s of part.match(/[^.!?\u061f;\n]+[.!?\u061f;\n]*/g) ?? []) {
      const words = s.trim().split(/\s+/); let line = "";
      for (const w of words) { if (line && line.length + w.length > 180) { out.push({ lang, t: line }); line = ""; } line += (line ? " " : "") + w; }
      if (/[\p{L}\d]/u.test(line)) out.push({ lang, t: line });
    }
  }
  return out;
}
function utter(lang: "en" | "ar", t: string) {
  return new Promise<void>((ok, no) => {
    const s = synth()!, u = new SpeechSynthesisUtterance(t), v = pick(lang); speaking = u;
    if (v) u.voice = v; u.lang = v?.lang ?? (lang === "ar" ? "ar-SA" : "en-US"); u.rate = state.rate * 0.95;
    // some phones never report the end of a sentence
    const t0 = setTimeout(ok, 4000 + (t.length * 130) / state.rate); const done = () => { clearTimeout(t0); ok(); };
    release = done; u.onend = done; u.onerror = (e) => { if (e.error === "not-allowed") { clearTimeout(t0); no(new Error("blocked")); } else done(); }; s.speak(u);
  });
}

/** Must be called from a tap the first time: that is what lets phones play sound. */
export async function play(group: string, pieces: Piece[]) {
  if (again && Date.now() > again) { cloud = true; misses = 0; again = 0; }
  stop(); const me = ++turn, s = synth(), list = pieces.map((p) => ({ ...p, say: spoken(p.text) })).filter((p) => p.say);
  if (!list.length) return;
  if (cloud && list.some((p) => p.clip)) { player ??= new Audio(); player.onended = player.onerror = null; player.src = SILENCE; player.play().catch(() => {}); }
  set({ group, key: list[0].key, waiting: true });
  try {
    for (let i = 0; i < list.length; i++) {
      const p = list[i];
      if (cloud && p.clip) {
        set({ key: p.key, waiting: true });
        try {
          const wait = clip(p); if (list[i + 1]?.clip) void clip(list[i + 1]).catch(() => {});
          const src = await wait; if (me !== turn) return;
          misses = 0; set({ waiting: false }); await playClip(src); if (me !== turn) return; continue;
        } catch (e) { if (me !== turn) return; if ((e as Error).name === "NotAllowedError") break; if (++misses > 1) { cloud = false; again = Date.now() + 60000; } }
      }
      if (!s) break;
      if (!s.getVoices().length) await new Promise<void>((ok) => { s.addEventListener("voiceschanged", () => ok(), { once: true }); setTimeout(ok, 700); });
      if (me !== turn) return;
      set({ key: p.key, waiting: false });
      for (const r of runs(p.say)) { if (r.lang === "ar" && s.getVoices().length && !pick("ar")) continue; await utter(r.lang, r.t); if (me !== turn) return; }
    }
  } catch {}
  if (me === turn) set({ group: null, key: null, waiting: false });
}
export const toggle = (group: string, pieces: Piece[]) => (state.group === group ? stop() : void play(group, pieces));
