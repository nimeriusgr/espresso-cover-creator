// CI smoke test for the video pipeline (runs on GitHub Actions, not locally).
// Makes a ProRes .mov with audio and an H.264 16:9 clip without audio, renders both with the
// real renderArgs() (name-tag strip + outro) and checks size and duration of the results.
const path = require("path");
const fs = require("fs");
const os = require("os");
const { run, probe, renderArgs } = require("../ffmpeg");

const APP = path.join(__dirname, "..", "app");
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "espresso-smoke-"));
const p = f => path.join(tmp, f);

async function must(args, what) {
  const r = await run(args);
  if (r.code !== 0) { console.error(r.stderr.slice(-3000)); throw new Error(what + " failed"); }
}

async function check(input, outro, tag, expectW, expectH) {
  const info = await probe(input);
  const out = p(path.basename(input) + ".out.mp4");
  const r = await run(renderArgs({ input, info, outro, tag, output: out }));
  if (r.code !== 0) { console.error(r.stderr.slice(-4000)); throw new Error("render failed for " + input); }
  const o = await probe(out), oi = await probe(outro);
  const want = info.duration + oi.duration;
  console.log(path.basename(input), "→", `${o.width}x${o.height}`, o.duration.toFixed(2) + "s",
    "(want", want.toFixed(2) + "s)", o.hasAudio ? "audio" : "NO AUDIO");
  if (o.width !== expectW || o.height !== expectH) throw new Error("wrong size");
  if (Math.abs(o.duration - want) > 0.5) throw new Error("wrong duration");
  if (!o.hasAudio) throw new Error("missing audio");
}

(async () => {
  // 1) vertical ProRes with audio, plus a name-tag strip sequence
  await must(["-y", "-f", "lavfi", "-i", "testsrc2=s=1080x1920:r=25:d=7", "-f", "lavfi", "-i", "sine=f=440:d=7",
    "-c:v", "prores_ks", "-profile:v", "2", "-c:a", "pcm_s16le", p("vertical.mov")], "make prores");
  fs.mkdirSync(p("tag"));
  await must(["-y", "-f", "lavfi", "-i", "color=c=red:s=1080x90:r=30:d=3.5", "-vf", "format=rgba",
    p("tag/t%04d.png")], "make tag frames");
  await check(p("vertical.mov"), path.join(APP, "outro-9x16.mp4"),
    { pattern: p("tag/t%04d.png"), fps: 30, start: 2.25, y: 1327 }, 1080, 1920);

  // 2) horizontal H.264 without audio, no tag
  await must(["-y", "-f", "lavfi", "-i", "testsrc2=s=1920x1080:r=30:d=4", "-c:v", "libx264", "-pix_fmt", "yuv420p",
    p("horizontal.mp4")], "make h264");
  await check(p("horizontal.mp4"), path.join(APP, "outro-16x9.mp4"), null, 1920, 1080);

  console.log("smoke test OK");
})().catch(e => { console.error(e); process.exit(1); });
