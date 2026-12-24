/** A result as a picture to send: the stairs climbed so far, the fire on the last of them, and the score. Drawn on the device; nothing is uploaded. */
import { PARTS } from "@/components/Flame";
export type Card = { title: string; pct: number; line: string };
const W = 1080, H = 1350, SITE = "step-master.vercel.app";
const FILL: Record<string, string> = { edge: "#d95f00", fire: "#ff9600", heart: "#ffd84d", spot: "#fff6cf" };
function fire(c: CanvasRenderingContext2D, x: number, y: number, w: number) {
  c.save(); c.translate(x - w / 2, y - (w * 74) / 64); c.scale(w / 64, w / 64);
  for (const [name, d] of PARTS) { const k = name.split(" ")[0], p = new Path2D(d); c.fillStyle = FILL[k]; c.fill(p); if (k === "edge") { c.strokeStyle = FILL.edge; c.lineWidth = 5; c.lineJoin = "round"; c.stroke(p); } }
  c.restore();
}
export async function drawCard({ title, pct, line }: Card): Promise<Blob> {
  const el = document.createElement("canvas"); el.width = W; el.height = H;
  const c = el.getContext("2d")!, css = getComputedStyle(document.documentElement), face = `${css.getPropertyValue("--font-display") || "sans-serif"}, sans-serif`, font = (n: number) => `800 ${n}px ${face}`;
  await Promise.all([document.fonts.load(font(80), "STEP 0123%"), document.fonts.load(font(80), "درجة")]).catch(() => {});
  const sky = c.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#182329"); sky.addColorStop(1, "#0c1317"); c.fillStyle = sky; c.fillRect(0, 0, W, H);
  // ten steps, one for every ten per cent
  const lit = Math.round(pct / 10), n = 10, x0 = 90, gap = 16, w = (W - 2 * x0 - gap * (n - 1)) / n, base = 1130, top = (i: number) => base - 80 - i * 52;
  const last = Math.max(0, lit - 1), fx = x0 + last * (w + gap) + w / 2;
  const glow = c.createRadialGradient(fx, top(last) - 90, 10, fx, top(last) - 90, 420); glow.addColorStop(0, "rgb(255 150 0 / .34)"); glow.addColorStop(1, "rgb(255 150 0 / 0)"); if (lit) { c.fillStyle = glow; c.fillRect(0, 0, W, H); }
  for (let i = 0; i < n; i++) {
    const x = x0 + i * (w + gap), y = top(i), on = i < lit;
    c.fillStyle = on ? "#3f9100" : "#1c282e"; c.beginPath(); c.roundRect(x, y + 14, w, base - y, 20); c.fill();
    c.fillStyle = on ? "#58cc02" : "#26343b"; c.beginPath(); c.roundRect(x, y, w, base - y, 20); c.fill();
  }
  if (lit) fire(c, fx, top(last) + 8, 170);
  c.textAlign = "left"; c.fillStyle = "#fff"; c.font = font(270); c.textBaseline = "alphabetic"; c.fillText(`${pct}%`, x0 - 10, 380);
  c.font = font(66); c.fillStyle = "#9be35a"; c.fillText(title, x0, 150);
  c.font = font(48); c.fillStyle = "#a9b8bf"; c.fillText(line, x0, 466);
  // the name of the site, with its own small stairs
  for (let i = 0; i < 5; i++) { c.fillStyle = "#58cc02"; c.beginPath(); c.roundRect(x0 + i * 17, 1262 - 14 - i * 11, 13, 14 + i * 11, 4); c.fill(); }
  c.font = font(46); c.fillStyle = "#fff"; c.fillText("STEP MASTER", x0 + 104, 1262);
  c.textAlign = "right"; c.font = font(34); c.fillStyle = "#a9b8bf"; c.fillText(SITE, W - x0, 1260);
  return new Promise((ok, no) => el.toBlob((b) => (b ? ok(b) : no(new Error("card"))), "image/png"));
}
