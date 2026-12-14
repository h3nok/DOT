// Narrates the film's opening in the author's voice, one take per on-screen line. Writes masters
// and a manifest the exporter mixes from: render-dark-film.mjs --voiceover=<run directory>.
//   pnpm dlx vite-node scripts/film-voiceover.mjs --recording=<file>   the author's own reading:
//     every line in order, about two seconds of silence between lines; split at those pauses.
//   pnpm dlx vite-node scripts/film-voiceover.mjs [--speed=0.91]       the local voice model
//     (offline: no network, the author's own reference recordings). --run=<dir> resumes a run,
//     generating only the lines it does not have yet.
// Each run is then transcribed for word timings (words.json), which time the film's subtitles.
// Takes stay private in artifacts/voiceover/film (git-ignored).
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { access, copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { detectRecordingScenes } from "./process-voiceover.mjs";
import { masterVoiceover, probeAudio, runFFmpeg } from "./voiceover-audio.mjs";

const CODE = path.resolve(import.meta.dirname, "../..");
// The voice model, its references and the takes live in the main checkout; a worktree narrates
// its own script with them by setting DOT_VOICE_ROOT to that checkout.
const ROOT = process.env.DOT_VOICE_ROOT ? path.resolve(process.env.DOT_VOICE_ROOT) : CODE;
const PRIVATE = path.join(ROOT, "artifacts/voiceover");
const option = (name, fallback) => process.argv.find((argument) => argument.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
const speed = Number(option("speed", "0.97"));
const recording = option("recording", null);
const { DARK_FILM_NARRATION, DARK_TRAILER_LINES } = await import(path.join(CODE, "frontend/src/blocks/films/darkFilmRevision.ts"));
// --opening narrates only the opening; by default the whole film, concepts included.
const narrated = process.argv.includes("--opening") ? DARK_FILM_NARRATION.slice(0, DARK_TRAILER_LINES.length) : DARK_FILM_NARRATION;
// --reuse=<run> keeps earlier takes of lines whose words have not changed.
const reuse = option("reuse", null);

// Every typed line, spoken as it appears. The title is said as a sentence.
const lines = narrated.map((line, index) => ({
  number: index + 1,
  text: /[.?!,]$/.test(line.speech) ? line.speech : `${line.speech}.`,
  display: line.text,
  speech: line.speech,
}));
const reference = path.join(PRIVATE, "reference/voice.wav");
const referenceText = path.join(PRIVATE, "reference/voice.txt");
const inWorkspace = (target) => `/workspace/${path.relative(ROOT, target)}`;

const sha = createHash("sha256").update(JSON.stringify(lines.map(({ text }) => text))).digest("hex").slice(0, 12);
const run = option("run", null) ? path.resolve(option("run")) : path.join(PRIVATE, "film", `${new Date().toISOString().replace(/[:.]/g, "-")}-${sha}`);
await mkdir(path.join(run, "masters"), { recursive: true });
if (reuse) {
  const earlier = JSON.parse(await readFile(path.join(path.resolve(reuse), "manifest.json"), "utf8")).lines;
  for (const line of lines) {
    // A take is reused only if it said exactly these words.
    const take = earlier.findIndex((item) => (item.speech ?? item.text) === line.speech);
    if (take >= 0) await copyFile(path.join(path.resolve(reuse), `raw-scene-${take + 1}.wav`), path.join(run, `raw-scene-${line.number}.wav`));
  }
}
const missing = [];
for (const line of lines) {
  try { await access(path.join(run, `raw-scene-${line.number}.wav`)); } catch { missing.push(line); }
}
console.log(`${lines.length - missing.length} takes reused, ${missing.length} to make`);
await writeFile(path.join(run, "scenes.json"), JSON.stringify(missing.map(({ number, text }) => ({ number, text })), null, 2));
console.log(`Narrating ${lines.length} lines into ${path.relative(ROOT, run)}`);

if (recording) {
  // The author's own reading, split at the deliberate pauses between lines and trimmed of silence.
  const segments = await detectRecordingScenes(path.resolve(recording), lines.length, { minSilenceSeconds: 1.6 });
  for (const [index, { start, end }] of segments.entries()) {
    await runFFmpeg([
      "-y", "-ss", String(start), "-to", String(end), "-i", path.resolve(recording), "-ac", "1",
      "-af", "silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse",
      path.join(run, `raw-scene-${index + 1}.wav`),
    ]);
  }
} else if (missing.length) {
  await readFile(reference);
  await synthesize();
}

/** Runs a script in the local voice image: offline, on the GPU (or CPU), with the project mounted. */
async function inVoiceImage(script, args, failure) {
  const uid = process.getuid?.() ?? 1000;
  const gid = process.getgid?.() ?? 1000;
  const child = spawn("docker", [
    // DOT_VOICE_CPU=1 runs without the GPU (slower), for when the driver is unavailable.
    "run", "--rm", "--network", "none", ...(process.env.DOT_VOICE_CPU ? [] : ["--gpus", "all"]), "--user", `${uid}:${gid}`,
    "-e", "HOME=/tmp", "-e", "HF_HOME=/hf-cache", "-e", "HF_HUB_DISABLE_XET=1", "-e", "HF_HUB_OFFLINE=1",
    "-e", "NUMBA_CACHE_DIR=/tmp/numba_cache", "-e", "MPLCONFIGDIR=/tmp/mpl",
    "-v", `${ROOT}:/workspace`, "-v", `${ROOT}/.cache/huggingface:/hf-cache`,
    "dot-voice-clone:local", "python3", "-u", `/workspace/frontend/scripts/${script}`, ...args,
  ], { stdio: "inherit" });
  const [code] = await once(child, "close");
  if (code !== 0) throw new Error(`${failure} exited ${code}.`);
}

async function synthesize() {
  await inVoiceImage("synthesize-voiceover.py", [
    "--manifest", inWorkspace(path.join(run, "scenes.json")), "--reference", inWorkspace(reference),
    "--reference-text", inWorkspace(referenceText), "--output", inWorkspace(run), "--speed", String(speed),
  ], "Local voice synthesis");
}

const manifest = [];
for (const { number, display, speech } of lines) {
  const master = path.join(run, "masters", `line-${number}.wav`);
  await masterVoiceover(path.join(run, `raw-scene-${number}.wav`), master, { leadInSeconds: 0.05, tailSeconds: 0.25 });
  const { durationSeconds } = await probeAudio(master);
  manifest.push({ text: display, speech, file: path.relative(run, master), durationSeconds });
}
await writeFile(path.join(run, "manifest.json"), `${JSON.stringify({ source: recording ? "recording" : "voice model", speed, lines: manifest }, null, 2)}\n`);
// When each word is said, so the film's subtitles land on the voice (words.json).
await inVoiceImage("transcribe-voiceover.py", ["--run", inWorkspace(run)], "Narration transcription");
console.log(`Ready: --voiceover=${run}`);
