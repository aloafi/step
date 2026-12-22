import { getModel, getWords } from "@/lib/server";
import { partText, passageLines, sayWords, spoken } from "@/lib/spoken";

// ElevenLabs "Mike". Only text already on the site can be spoken: the address names a question part, a passage sentence or a word, never free text.
const VOICE = "cBTYF7NiJbR8Bvmdeuse";
const SECTIONS = process.env.VOICE_SECTIONS ?? "lgrv"; // l listening, g grammar, r reading, v words
const none = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/** l03-q001.A, r44-p02.3-1 (line and sentence) or v001.w */
async function lookup(id: string): Promise<string> {
  const word = /^(v\d{3})\.([ws])$/.exec(id); if (word) return (await getWords())[word[1]]?.[word[2] as "w" | "s"] ?? "";
  const m = /^([grl]\d{2})-(?:([a-z]\d{2,3})\.(q|[A-E])|([a-z]\d{2,3})\.(\d{1,3})-(\d{1,3}))$/.exec(id); if (!m) return "";
  const model = await getModel(m[1]); if (!model) return "";
  if (m[4]) return passageLines(model.passages.find((p) => p.id === `${m[1]}-${m[4]}`)?.text ?? null)[Number(m[5])]?.bits[Number(m[6])] ?? "";
  const q = model.questions.find((x) => x.id === `${m[1]}-${m[2]}`); return q ? partText(q, m[3]) : "";
}

export async function GET(_: Request, { params }: { params: Promise<{ clip: string }> }) {
  const id = (await params).clip, key = process.env.ELEVENLABS_API_KEY;
  if (!/^[lgrv]\d/.test(id)) return none(404);
  if (!key || !SECTIONS.includes(id[0])) return none(503);
  const text = spoken(await lookup(id));
  if (!text || text.length > 700) return none(404);
  // kept by the platform cache, so each sentence is paid for once
  const ask = () => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_64`, {
    method: "POST", cache: "force-cache", headers: { "xi-api-key": key, "Content-Type": "application/json" },
    body: JSON.stringify({ text, model_id: "eleven_flash_v2_5", voice_settings: { stability: 0.6, similarity_boost: 0.75 } }),
  });
  let r = await ask();
  // busy moments pass quickly; a refused key or an empty balance is not retried
  for (let i = 1; i < 4 && (r.status === 409 || r.status === 429 || r.status >= 500); i++) { await new Promise((ok) => setTimeout(ok, i * 500)); r = await ask(); }
  if (!r.ok) { console.error("voice", r.status, (await r.text()).slice(0, 200)); return none(503); }
  const { audio_base64, alignment } = (await r.json()) as { audio_base64: string; alignment?: { characters: string[]; character_start_times_seconds: number[] } | null };
  return new Response(Buffer.from(audio_base64, "base64"), { headers: { "Content-Type": "audio/mpeg", "X-Words": wordTimes(text, alignment), "Cache-Control": "public, max-age=2592000, s-maxage=31536000, immutable" } });
}
/** when each word starts, in hundredths of a second */
function wordTimes(text: string, a?: { characters: string[]; character_start_times_seconds: number[] } | null): string {
  if (!a) return "";
  const at: number[] = []; let open = false, word = "", start = 0;
  const close = () => { if (open && sayWords(word).length) at.push(Math.round(start * 100)); open = false; word = ""; };
  a.characters.forEach((c, i) => { if (/^\s*$/.test(c)) return close(); if (!open) { open = true; start = a.character_start_times_seconds[i]; } word += c; });
  close(); return at.length === sayWords(text).length ? at.join(",") : "";
}
