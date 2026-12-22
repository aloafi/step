import { createHash } from "node:crypto";
// Temporary: compares voice models once, then goes away.
export const dynamic = "force-dynamic"; export const maxDuration = 60;
const TEXT = "If neither of them is a superstar, he will know immediately that the brighter star is closer.";
export async function GET(req: Request) {
  const u = new URL(req.url), key = process.env.ELEVENLABS_API_KEY;
  if (createHash("sha256").update(u.searchParams.get("t") ?? "").digest("hex") !== "e49236ef565ec67e2ef1f6f8f4452beedfa8aa800c0bf18d2fafb5fae3b98c5a" || !key) return new Response(null, { status: 404 });
  const cases: [string, string, object][] = [
    ["flash", "eleven_flash_v2_5", {}], ["ml2", "eleven_multilingual_v2", {}], ["v4", "eleven_v4", { text: "[warmly] " + TEXT }], ["v4 ctx", "eleven_v4", { previous_text: "Suppose an astronomer observes two stars, one brighter than the other.", next_text: "Astronomers have instruments." }],
    ["v4t", "eleven_v4_turbo", { text: "[warmly] " + TEXT }], ["v4t ctx", "eleven_v4_turbo", { previous_text: "Suppose an astronomer observes two stars, one brighter than the other." }],
  ];
  const out = [];
  for (const [name, model_id, extra] of cases.filter((c) => (u.searchParams.get("c") ?? "").split(",").includes(c[0]))) {
    const t0 = Date.now(), r = await fetch("https://api.elevenlabs.io/v1/text-to-speech/cBTYF7NiJbR8Bvmdeuse/with-timestamps?output_format=mp3_44100_64", { method: "POST", cache: "no-store", headers: { "xi-api-key": key, "Content-Type": "application/json" }, body: JSON.stringify({ text: TEXT, model_id, ...extra }) });
    const j = await r.json().catch(() => null), a = j?.alignment;
    out.push({ name, status: r.status, ms: Date.now() - t0, cost: r.headers.get("character-cost"), bytes: j?.audio_base64?.length, chars: a?.characters?.slice(0, 14).join(""), n: a?.characters?.length, starts: a?.character_start_times_seconds?.slice(0, 14), end: a?.character_end_times_seconds?.at(-1), err: r.ok ? undefined : JSON.stringify(j).slice(0, 300) });
  }
  return Response.json(out);
}
