import { after } from "next/server";
import { allModels, getModel, getWords } from "@/lib/server";
import { textWords } from "@/lib/textwords";
import { partText, passageLines, sayWords, spoken } from "@/lib/spoken";
import { claim, fingerprint, keep, kept, release, type Kept } from "@/lib/store";

// ElevenLabs "Mike". Only text already on the site can be spoken: the address names a question part, a passage sentence or a word, never free text.
const VOICE = "cBTYF7NiJbR8Bvmdeuse";
// expressive and quick, at the price of Flash (measured: about 0.2 credit a character); Flash stays as the spare
const MODEL = process.env.VOICE_MODEL ?? "eleven_v4_turbo", SPARE = "eleven_flash_v2_5";
const SECTIONS = process.env.VOICE_SECTIONS ?? "lgrv"; // l listening, g grammar, r reading, v words
const none = (status: number) => new Response(null, { status, headers: { "Cache-Control": "no-store" } });

/** what to say, how to say it, and what stands around it */
type Line = { text: string; tone: string; before?: string; after?: string };
/** A mood for the whole sentence. Options and words get none: a warmer option would hint at the answer. */
const mood = (t: string) => (/[?\u061f]\s*$/.test(t) ? "[curious]" : /!/.test(t) ? "[expressive]" : "[warmly]");

/** the words of /vocab/texts, worked out once for as long as this server lives */
let common: Promise<Set<string>> | null = null;
const commonWords = () => (common ??= allModels().then((ms) => Promise.all(ms.filter((m) => m.id[0] === "r").map((m) => getModel(m.id)))).then((ms) => new Set(textWords(ms).words.map((x) => x.w))).catch((e) => { common = null; throw e; }));
/** l03-q001.A, r44-p02.3-1 (line and sentence), v001.w or t-produce */
async function lookup(id: string): Promise<Line | null> {
  const met = /^t-([a-z]{2,20})$/.exec(id); if (met) return (await commonWords()).has(met[1]) ? { text: met[1], tone: "" } : null;
  const word = /^(v\d{3})\.([ws])$/.exec(id); if (word) return { text: spoken((await getWords())[word[1]]?.[word[2] as "w" | "s"] ?? ""), tone: "" };
  const m = /^([grl]\d{2})-(?:([a-z]\d{2,3})\.(q|[A-E])|([a-z]\d{2,3})\.(\d{1,3})-(\d{1,3}))$/.exec(id); if (!m) return null;
  const model = await getModel(m[1]); if (!model) return null;
  if (m[4]) {
    // a sentence is read knowing its neighbours, so the passage flows instead of starting over each time
    const lines = passageLines(model.passages.find((p) => p.id === `${m[1]}-${m[4]}`)?.text ?? null), all = lines.flatMap((l, i) => l.bits.map((b, k) => ({ at: `${i}-${k}`, text: spoken(b) })));
    const n = all.findIndex((x) => x.at === `${Number(m[5])}-${Number(m[6])}`); if (n < 0) return null;
    return { text: all[n].text, tone: mood(all[n].text), before: all[n - 1]?.text, after: all[n + 1]?.text };
  }
  const q = model.questions.find((x) => x.id === `${m[1]}-${m[2]}`); if (!q) return null;
  const text = spoken(partText(q, m[3])); return { text, tone: m[3] === "q" ? mood(text) : "" };
}

const YEAR = 31536000;
/** a kept recording never changes, so every cache on the way may hold it; a new one is asked for again soon, to be served from the store */
const speak = (sound: BodyInit, words: string, s = YEAR) => new Response(sound, { headers: { "Content-Type": "audio/mpeg", "X-Words": words, "Cache-Control": `public, max-age=2592000, s-maxage=${s}, immutable` } });

export async function GET(req: Request, { params }: { params: Promise<{ clip: string }> }) {
  const id = (await params).clip, key = process.env.ELEVENLABS_API_KEY;
  if (!/^(?:[lgrv]\d|t-)/.test(id)) return none(404);
  const line = await lookup(id);
  if (!line?.text || line.text.length > 700) return none(404);
  const { text } = line;

  // 1. already recorded: from the store, free
  const own = fingerprint(VOICE, line.tone, text), who = req.headers.get("x-vercel-oidc-token"), slip = { key: own, clip: id, chars: text.length };
  let old: Kept | null;
  try { old = await kept(own); } catch (e) { console.error("store", String(e)); return none(503); }
  if (old) return speak(old.sound, old.words);
  if (!key || !SECTIONS.includes(id[0] === "t" ? "v" : id[0])) return none(503);
  // 2. somebody is recording it this second: wait for theirs instead of paying for a second one
  let turn = await claim(slip, who);
  for (let i = 0; i < 12 && turn === "wait"; i++) { await new Promise((ok) => setTimeout(ok, 450)); old = await kept(own).catch(() => null); if (old) return speak(old.sound, old.words); }
  if (turn === "wait") { turn = await claim(slip, who); if (turn === "wait") return none(503); }

  // 3. never recorded: record it once, answer at once, keep it behind the answer
  // the platform cache stays as a second net, should keeping fail
  const ask = (body: object) => fetch(`https://api.elevenlabs.io/v1/text-to-speech/${VOICE}/with-timestamps?output_format=mp3_44100_64`, {
    method: "POST", cache: "force-cache", headers: { "xi-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify(body),
  });
  const lively = MODEL.startsWith("eleven_v4") || MODEL === "eleven_v3";
  let tone = lively && line.tone ? `${line.tone} ` : "";
  const best = { text: tone + text, model_id: MODEL, voice_settings: { stability: line.tone ? 0.4 : 0.6, similarity_boost: 0.8 }, ...(line.before ? { previous_text: line.before } : {}), ...(line.after ? { next_text: line.after } : {}) };
  let r = await ask(best), used = MODEL;
  // busy moments pass quickly; a refused key or an empty balance is not retried
  for (let i = 1; i < 4 && (r.status === 409 || r.status === 429 || r.status >= 500); i++) { await new Promise((ok) => setTimeout(ok, i * 500)); r = await ask(best); }
  if (r.status === 400 || r.status === 404 || r.status === 422) { console.error("voice", MODEL, r.status, (await r.text()).slice(0, 200)); tone = ""; used = SPARE; r = await ask({ text, model_id: SPARE, voice_settings: { stability: 0.5, similarity_boost: 0.75 } }); }
  if (!r.ok) { console.error("voice", r.status, (await r.text()).slice(0, 200)); after(() => release(slip, who)); return none(503); }
  const { audio_base64, alignment } = (await r.json()) as { audio_base64: string; alignment?: Times | null };
  const sound = new Uint8Array(Buffer.from(audio_base64, "base64")), words = wordTimes(text, tone.length, alignment);
  after(() => keep({ ...slip, model: used, words }, who, sound));
  return speak(sound, words, 60);
}

type Times = { characters: string[]; character_start_times_seconds: number[] };
/** when each word starts, in hundredths of a second; the first `skip` characters are the mood, which is not spoken */
function wordTimes(text: string, skip: number, a?: Times | null): string {
  if (!a) return "";
  const at: number[] = []; let open = false, word = "", start = 0, seen = 0;
  const close = () => { if (open && sayWords(word).length) at.push(Math.round(start * 100)); open = false; word = ""; };
  a.characters.forEach((c, i) => { seen += c.length; if (seen <= skip) return; if (/^\s*$/.test(c)) return close(); if (!open) { open = true; start = a.character_start_times_seconds[i]; } word += c; });
  close(); return at.length === sayWords(text).length ? at.join(",") : "";
}
