// Cloudflare Pages Function: speech-to-text with Whisper large-v3-turbo on Workers AI.
// POST { audio: base64 WAV (16 kHz mono), prompt?: string } → Whisper output (segments with word timestamps).
const MODEL = "@cf/openai/whisper-large-v3-turbo";

export async function onRequestPost({ request, env }) {
  const origin = request.headers.get("Origin") || "";
  // Only the Studio's own pages may call this: a browser always sends Origin with a POST, so a missing one is not a Studio page.
  if (!/^https:\/\/([a-z0-9-]+\.)?espresso-covers\.pages\.dev$/.test(origin) && !/^http:\/\/localhost(:\d+)?$/.test(origin))
    return Response.json({ error: "forbidden" }, { status: 403 });
  let body;
  try { body = await request.json(); } catch { return Response.json({ error: "bad json" }, { status: 400 }); }
  const { audio, prompt } = body || {};
  if (typeof audio !== "string" || audio.length < 100 || audio.length > 20_000_000)
    return Response.json({ error: "bad audio" }, { status: 400 });
  const input = { audio, task: "transcribe", language: "el", vad_filter: false };
  if (typeof prompt === "string" && prompt.trim()) input.initial_prompt = prompt.trim().slice(0, 600);
  try {
    const r = await env.AI.run(MODEL, input);
    return Response.json(r);
  } catch (e) {
    return Response.json({ error: String((e && e.message) || e) }, { status: 502 });
  }
}
