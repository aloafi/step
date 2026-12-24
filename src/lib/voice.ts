"use client";
import { useSyncExternalStore } from "react";
import { sayWords, spoken, stamp } from "./spoken";

/** One voice for the whole site. A piece with a clip uses the recorded voice; everything else, and any clip that fails, uses the voice built into the device. */
export type Piece = { key: string; text: string; clip?: string };
type Clip = { src: string; at: number[] };
type State = { group: string | null; key: string | null; waiting: boolean; rate: number; auto: string | null; wpm: number; silent: boolean };

const SILENCE = "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBAAAAABAAEARKwAAIhYAQACABAAZGF0YQQAAAAAAAAA";
export const RATES = [0.75, 1, 1.25, 1.5, 2];
const PACES = [100, 130, 160, 200, 240];
const idle: State = { group: null, key: null, waiting: false, rate: 1, auto: null, wpm: 130, silent: false };
let state = idle, ready = false, turn = 0, cloud = true, misses = 0, again = 0, player: HTMLAudioElement | null = null, release: (() => void) | null = null;
const heard = new Set<() => void>(), clips = new Map<string, Promise<Clip>>();
let speaking: SpeechSynthesisUtterance | null = null; // Chrome forgets an utterance nobody holds

/** which word is being said right now; key "" means silence */
const watchers = new Set<(key: string, word: number) => void>();
export const onWord = (f: (key: string, word: number) => void) => { watchers.add(f); return () => void watchers.delete(f); };
let last = "";
const tell = (key: string, word: number) => { const id = `${key}#${word}`; if (id !== last) { last = id; watchers.forEach((f) => f(key, word)); } };
/** time a word takes, by its length; corrected by how long the device really needs */
const cost = (w: string) => 0.11 + 0.055 * w.length; let pace = 1;
/** calls back with the word at the current time until stopped; `at` are the times words start */
function follow(key: string, base: number, at: () => number[], clock: () => number) {
  let id = 0; const step = () => { const t = clock() + 0.05, a = at(); let i = 0; while (i + 1 < a.length && a[i + 1] <= t) i++; if (a.length) tell(key, base + i); id = requestAnimationFrame(step); };
  id = requestAnimationFrame(step); return () => cancelAnimationFrame(id);
}
const starts = (words: string[]) => { let t = 0; return words.map((w) => { const s = t; t += cost(w); return s; }); };

const set = (s: Partial<State>) => { state = { ...state, ...s }; heard.forEach((f) => f()); };
const keep = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch {} };
const subscribe = (f: () => void) => {
  if (!ready) { ready = true; try { const r = Number(localStorage.getItem("step-rate")), w = Number(localStorage.getItem("step-wpm")); state = { ...state, wpm: PACES.includes(w) ? w : 130, rate: RATES.includes(r) ? r : 1, auto: localStorage.getItem("step-auto") }; } catch {} cloud = document.documentElement.dataset.voice === "1"; queueMicrotask(() => heard.forEach((x) => x())); }
  heard.add(f); return () => { heard.delete(f); };
};
export const useVoice = () => useSyncExternalStore(subscribe, () => state, () => idle);

const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);

/** where a long reading was stopped, so it can go on from there */
const spots = new Map<string, string>();
export const spot = (group: string) => spots.get(group);

export function stop() {
  if (state.group && state.key && !state.silent) spots.set(state.group, state.key);
  turn++; release?.(); release = null; player?.pause(); synth()?.cancel(); speaking = null; tell("", 0);
  if (state.group) set({ group: null, key: null, waiting: false, silent: false });
}
export function setRate(rate: number) {
  if (rate === state.rate || !RATES.includes(rate)) return; keep("step-rate", String(rate)); if (player) player.playbackRate = rate; set({ rate });
}
/** one step faster or slower; the light goes on from the word it is at */
export function setPace(by: 1 | -1) { const wpm = PACES[Math.max(0, Math.min(PACES.length - 1, PACES.indexOf(state.wpm) + by))]; keep("step-wpm", String(wpm)); set({ wpm }); }
export const paceEnds = (wpm: number) => [wpm === PACES[0], wpm === PACES[PACES.length - 1]];
export function setAuto(on: boolean) { keep("step-auto", on ? "1" : "0"); set({ auto: on ? "1" : "0" }); }

function clip(p: Piece): Promise<Clip> {
  const url = `/api/say/${p.clip}?v=${stamp(p.text)}&w=2`; let c = clips.get(url);
  if (!c) {
    const cut = new AbortController(), t = setTimeout(() => cut.abort(), 8000);
    c = fetch(url, { signal: cut.signal }).then((r) => { if (!r.ok) throw new Error(String(r.status)); const at = (r.headers.get("x-words") ?? "").split(",").filter(Boolean).map((n) => Number(n) / 100); return r.blob().then((b) => ({ src: URL.createObjectURL(b), at })); }).finally(() => clearTimeout(t));
    c.catch(() => clips.delete(url)); clips.set(url, c);
    if (clips.size > 60) { const [old, u] = clips.entries().next().value!; clips.delete(old); u.then((x) => URL.revokeObjectURL(x.src), () => {}); }
  }
  return c;
}
/** the first sentence is fetched before it is asked for, where listening is what the page is for */
export const warm = (p?: Piece) => { if (p?.clip && document.documentElement.dataset.voice === "1") void clip(p).catch(() => {}); };
function playClip({ src, at }: Clip, key: string, words: string[]) {
  let quiet = () => {};
  return new Promise<void>((ok, no) => {
    const a = player!, guess = starts(words), whole = guess.length ? guess[guess.length - 1] + cost(words[words.length - 1]) : 1;
    // real times from the voice service; without them, spread the words over the length of the clip
    quiet = follow(key, 0, () => (at.length === words.length ? at : a.duration > 0 ? guess.map((t) => (t / whole) * a.duration) : []), () => a.currentTime); release = ok; a.onended = () => ok(); a.onerror = () => no(new Error("clip"));
    a.src = src; a.playbackRate = state.rate; a.play().catch(no);
  }).finally(() => quiet());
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
function utter(lang: "en" | "ar", t: string, key: string, base: number) {
  let quiet = () => {}; const words = sayWords(t);
  return new Promise<void>((ok, no) => {
    const s = synth()!, u = new SpeechSynthesisUtterance(t), v = pick(lang); speaking = u;
    if (v) u.voice = v; u.lang = v?.lang ?? (lang === "ar" ? "ar-SA" : "en-US"); u.rate = state.rate * 0.95;
    // some phones never report the end of a sentence
    const t0 = setTimeout(ok, 4000 + (t.length * 130) / state.rate); let from = 0, exact = false; const done = () => { clearTimeout(t0); if (from && !exact && words.length > 3) pace = Math.min(2, Math.max(0.5, pace * 0.5 + 0.5 * (((performance.now() - from) / 1000) * u.rate) / words.reduce((n, w) => n + cost(w), 0))); ok(); };
    u.onstart = () => { from = performance.now(); if (!exact) quiet = follow(key, base, () => starts(words).map((x) => (x * pace) / u.rate), () => (performance.now() - from) / 1000); };
    // most devices report each word as they say it; the rest are followed by time
    u.onboundary = (e) => { if (e.name && e.name !== "word") return; exact = true; quiet(); tell(key, base + Math.min(words.length - 1, sayWords(t.slice(0, e.charIndex)).length)); };
    release = done; u.onend = done; u.onerror = (e) => { if (e.error === "not-allowed") { clearTimeout(t0); no(new Error("blocked")); } else done(); }; s.speak(u);
  }).finally(() => quiet());
}

/** Must be called from a tap the first time: that is what lets phones play sound. */
export async function play(group: string, pieces: Piece[], from = 0) {
  if (again && Date.now() > again) { cloud = true; misses = 0; again = 0; }
  stop(); const me = ++turn, s = synth(), list = pieces.slice(from).map((p) => ({ ...p, say: spoken(p.text) })).filter((p) => p.say);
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
          misses = 0; set({ waiting: false }); await playClip(src, p.key, sayWords(p.say)); if (me !== turn) return; continue;
        } catch (e) { if (me !== turn) return; if ((e as Error).name === "NotAllowedError") break; if (++misses > 1) { cloud = false; again = Date.now() + 60000; } }
      }
      if (!s) break;
      if (!s.getVoices().length) await new Promise<void>((ok) => { s.addEventListener("voiceschanged", () => ok(), { once: true }); setTimeout(ok, 700); });
      if (me !== turn) return;
      set({ key: p.key, waiting: false });
      let base = 0;
      for (const r of runs(p.say)) { const n = sayWords(r.t).length; if (!(r.lang === "ar" && s.getVoices().length && !pick("ar"))) await utter(r.lang, r.t, p.key, base); base += n; if (me !== turn) return; }
    }
  } catch {}
  if (me === turn) { tell("", 0); if (state.key === list[list.length - 1].key) spots.delete(group); }
  if (me === turn) set({ group: null, key: null, waiting: false });
}
/** Silent reading at a chosen speed: the light walks over the words, nothing is played. Resolves to true if it reached the end. */
export async function lead(group: string, pieces: Piece[], from = 0): Promise<boolean> {
  stop(); const me = ++turn, list = pieces.slice(from).map((p) => ({ key: p.key, words: sayWords(spoken(p.text)) })).filter((p) => p.words.length); if (!list.length) return false;
  const all = list.flatMap((p) => p.words), even = all.reduce((n, w) => n + cost(w), 0) / all.length; // seconds an average word takes in `cost`
  set({ group, key: list[0].key, waiting: false, silent: true });
  for (const p of list) {
    if (me !== turn) return false; set({ key: p.key });
    const at = starts(p.words), end = at[at.length - 1] + cost(p.words[p.words.length - 1]);
    await new Promise<void>((ok) => {
      release = ok; let t = 0, was = performance.now(), id = 0;
      const step = (now: number) => {
        t += (Math.min(250, Math.max(0, now - was)) / 1000) * (state.wpm / 60) * even; was = now; if (me !== turn) return ok(); if (t >= end) return ok();
        let i = 0; while (i + 1 < at.length && at[i + 1] <= t) i++; tell(p.key, i); id = requestAnimationFrame(step);
      };
      id = requestAnimationFrame(step); void id;
    });
  }
  if (me !== turn) return false; tell("", 0); set({ group: null, key: null, silent: false }); return true;
}
/** from where it was stopped, if it was */
export const toggle = (group: string, pieces: Piece[]) => (state.group === group ? stop() : void play(group, pieces, Math.max(0, pieces.findIndex((p) => p.key === spot(group)))));
