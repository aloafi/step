import { getModel } from "@/lib/server";
import { partText, spoken } from "@/lib/spoken";

// ElevenLabs "Mike". Only text already on the site can be spoken: the address names a question part, never free text.
const VOICE = "cBTYF7NiJbR8Bvmdeuse";
const SECTIONS = process.env.VOICE_SECTIONS ?? "l";
const none = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

export async function GET(_: Request, { params }: { params: Promise<{ clip: string }> }) {
  const m = /^(([grl])\d{2})-([qn]\d{3})\.(q|[A-E])$/.exec((await params).clip), key = process.env.ELEVENLABS_API_KEY;
  if (!m) return none(404);
  if (!key || !SECTIONS.includes(m[2])) return none(503);
  const q = (await getModel(m[1]))?.questions.find((x) => x.id === `${m[1]}-${m[3]}`), text = q ? spoken(partText(q, m[4])) : "";
  if (!text || text.length > 600) return none(404);
  // kept by the platform cache, so each sentence is paid for once
  const ask = () => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}?output_format=mp3_44100_64`, {
    method: "POST", cache: "force-cache", headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_flash_v2_5", voice_settings: { stability: 0.6, similarity_boost: 0.75 } }),
  });
  let r = await ask();
  // busy moments pass quickly; a refused key or an empty balance is not retried
  for (let i = 1; i < 4 && (r.status === 409 || r.status === 429 || r.status >= 500); i++) { await new Promise((ok) => setTimeout(ok, i * 500)); r = await ask(); }
  if (!r.ok) { console.error("voice", r.status, (await r.text()).slice(0, 200)); return none(503); }
  return new Response(await r.arrayBuffer(), { headers: { "Content-Type": "audio/mpeg", "Cache-Control": "public, max-age=2592000, s-maxage=31536000, immutable" } });
}
