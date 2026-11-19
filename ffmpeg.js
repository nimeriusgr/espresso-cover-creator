// ffmpeg helpers shared by the app (main.js) and the CI smoke test (scripts/smoke.js).
const { spawn } = require("child_process");

// ffmpeg-static lives inside app.asar.unpacked once packaged.
const FFMPEG = require("ffmpeg-static").replace("app.asar", "app.asar.unpacked");

function run(args, { onStderr, stdout = false, onSpawn } = {}) {
  return new Promise((resolve, reject) => {
    const p = spawn(FFMPEG, args, { windowsHide: true });
    onSpawn && onSpawn(p);
    const out = [], err = [];
    p.stdout.on("data", d => stdout && out.push(d));
    p.stderr.on("data", d => { err.push(d); onStderr && onStderr(d.toString()); });
    p.on("error", reject);
    p.on("close", code => resolve({ code, stdout: Buffer.concat(out), stderr: Buffer.concat(err).toString() }));
  });
}

// Size / duration / audio from `ffmpeg -i` (no ffprobe needed).
async function probe(file) {
  const { stderr } = await run(["-hide_banner", "-i", file]);
  const dur = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
  const video = /Stream #\d+:\d+[^\n]*Video:[^\n]*?(\d{2,5})x(\d{2,5})/.exec(stderr);
  if (!video) throw new Error("Δεν βρέθηκε εικόνα σε αυτό το αρχείο.");
  let w = +video[1], h = +video[2];
  const rot = /rotation of (-?\d+(?:\.\d+)?) degrees/.exec(stderr) || /rotate\s*:\s*(-?\d+)/.exec(stderr);
  if (rot && Math.abs(Math.round(+rot[1])) % 180 === 90) [w, h] = [h, w];   // ffmpeg auto-rotates
  return {
    width: w - (w % 2), height: h - (h % 2),
    duration: dur ? (+dur[1]) * 3600 + (+dur[2]) * 60 + (+dur[3]) : 0,
    hasAudio: /Stream #\d+:\d+[^\n]*Audio:/.test(stderr)
  };
}

// Arguments for: input video (+ optional name-tag PNG strip sequence) + outro → H.264/AAC MP4.
// tag = { pattern, fps, start, y } where pattern is like ".../t%04d.png"
function renderArgs({ input, info, outro, tag, output }) {
  const W = info.width, H = info.height;
  const args = ["-hide_banner", "-y", "-i", input];
  let idx = 1, tagIdx = -1, silIdx = -1;
  if (tag) { args.push("-framerate", String(tag.fps), "-i", tag.pattern); tagIdx = idx++; }
  args.push("-i", outro); const outroIdx = idx++;
  if (!info.hasAudio) { args.push("-f", "lavfi", "-t", String(info.duration), "-i", "anullsrc=r=48000:cl=stereo"); silIdx = idx++; }

  const f = [`[0:v]scale=${W}:${H},setsar=1,fps=30,format=yuv420p[base]`];
  if (tagIdx >= 0) {
    f.push(`[${tagIdx}:v]format=rgba,setpts=PTS-STARTPTS+${tag.start}/TB[tag]`);
    f.push(`[base][tag]overlay=0:${Math.round(tag.y)}:eof_action=pass,format=yuv420p[v0]`);
  } else {
    f.push(`[base]null[v0]`);
  }
  f.push(`[${outroIdx}:v]scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H},setsar=1,fps=30,format=yuv420p[v1]`);
  f.push(`[${silIdx >= 0 ? silIdx : 0}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a0]`);
  f.push(`[${outroIdx}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo[a1]`);
  f.push(`[v0][a0][v1][a1]concat=n=2:v=1:a=1[v][a]`);

  args.push("-filter_complex", f.join(";"), "-map", "[v]", "-map", "[a]",
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", output);
  return args;
}

module.exports = { FFMPEG, run, probe, renderArgs };
