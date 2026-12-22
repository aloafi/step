/** Small sounds made in the browser itself, nothing to download. Can be turned off from the home page. */
let ctx: AudioContext | null = null;
const wake = () => { try { ctx ??= new AudioContext(); if (ctx.state === "suspended") void ctx.resume(); } catch {} };
if (typeof window !== "undefined") addEventListener("pointerdown", () => { if (soundOn()) wake(); }, { passive: true }); // browsers allow sound only after a touch
export const soundOn = () => { try { return localStorage.getItem("step-sound") !== "0"; } catch { return true; } };
export const setSound = (on: boolean) => { try { localStorage.setItem("step-sound", on ? "1" : "0"); } catch {} };

function note(hz: number, at: number, long: number, loud = 0.11, type: OscillatorType = "sine", to = hz) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
  o.type = type; o.frequency.setValueAtTime(hz, t); if (to !== hz) o.frequency.exponentialRampToValueAtTime(to, t + long);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(loud, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + long);
  o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + long + 0.02);
}
const play = (f: () => void) => { if (!soundOn()) return; wake(); try { f(); } catch {} };
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24], step = (k: number) => 523.25 * 2 ** (SCALE[Math.max(0, Math.min(k, SCALE.length - 1))] / 12);
export const sound = {
  /** each right answer in a row sounds one step higher */
  good: (run = 1) => play(() => { note(step(run - 1), 0, 0.16); note(step(run + 1), 0.09, 0.28); }),
  /** one note of the climb on the result page */
  step: (k: number) => play(() => note(step(k), 0, 0.3)),
  bad: () => play(() => note(208, 0, 0.26, 0.12, "triangle", 139)),
  done: () => play(() => [0, 2, 3, 5].forEach((k, i) => note(step(k), i * 0.1, 0.4))),
};
