import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { once } from "node:events";
import { existsSync } from "node:fs";
import { copyFile, mkdir, mkdtemp, open, readFile, rename, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "@playwright/test";

import { VOICE_DELAY_SECONDS, loadNarrationWordTimings } from "./film-caption-timing.mjs";
import { droneKeyframes, renderDrone } from "./film-score.mjs";
import { renderModernScore, scoreKeyframes } from "./film-score-modern.mjs";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

// Export the review draft locally. This never changes the live film or old media.
// L1/L8/L10: deterministic frames and soft typing preserve the viewer's single focus.
//
// The film is rendered in segments (each trailer shot, each concept, the closing mark). A
// segment is keyed by what its frames look like: a probe frame every second is hashed, and a
// segment whose probes match a cached one is reused without re-rendering. The pieces are
// joined without re-encoding, so after the first export only the segments that changed cost time.
const arguments_ = process.argv.slice(2);
const option = (name, fallback) => arguments_.find((argument) => argument.startsWith(`--${name}=`))?.slice(name.length + 3) ?? fallback;
if (arguments_.includes("--help")) {
  console.log(`Usage: node scripts/render-dark-film.mjs [options]
  --url=http://127.0.0.1:5173/_preview/film-dark?render=1
  --density=1          Export 1920×1080 instead of 3840×2160 UHD (default: 2)
  --voiceover=<dir>    Mix the author's narration from scripts/film-voiceover.mjs into the opening
  --score=modern       Soundtrack: modern (stereo drone, pulse, grains, risers; default) or drone (the v18 hum)
  --loudness=-14       Published loudness in LUFS for a narrated film (default -14, YouTube's reference)
  --tone=light         Export the light version, with the page in its light theme (default: dark)
  --output=/tmp/dot-film-revised-dark
  --fps=30             Frames per second (default: 30)
  --workers=4          Concurrent browser pages (default: up to 4)
  --suffix=revised-dark-v4  Suffix for exported filenames (default: revised-dark)
  --only=erosion,normal     Render only these segments (ids or label words) to their own preview files
  --cache=<dir>        Where rendered segments are kept (default: artifacts/film-cache)
  --no-cache           Render every segment afresh and keep nothing
  --probe-every=1      Seconds between the probe frames that identify a segment (default: 1)
  --reuse-body=/path/to/previous.mp4  Reuse its unchanged video after --body-start
  --body-start=30      First second of the previous film's body
  --samples=3,12,20,28,40,47,55,62,73  Contact-sheet sample times
  --poster=73          Poster time in seconds
  --excerpt=0:78       Also export this interval from the opening
  --excerpt-name=dot-opening-trailer-dark-v5  Excerpt filename stem
  --opening-only       Export the opening and contact sheet only
  --stills-only        Export the contact sheet only
  DOT_FFMPEG           Path to a local ffmpeg with libx264 and AAC
  DOT_FFPROBE          Optional companion ffprobe path`);
  process.exit(0);
}

const TONE = option("tone", "dark");
// The tone is the film's own palette and the page's theme together, so the two never disagree.
const URL = (() => {
  const url = new globalThis.URL(option("url", "http://127.0.0.1:5173/_preview/film-dark?render=1"));
  url.searchParams.set("tone", TONE);
  // With the author's voice, the opening's words are his subtitles, and its keys fall silent.
  if (option("voiceover", null)) url.searchParams.set("captions", "spoken");
  return url.href;
})();
const OUTPUT = path.resolve(option("output", "/tmp/dot-film-revised-dark"));
const FPS = Number(option("fps", "30"));
const WORKERS = Number(option("workers", String(Math.min(4, os.availableParallelism()))));
const FFMPEG = process.env.DOT_FFMPEG || (existsSync("/tmp/dot-channel-video-tools/ffmpeg") ? "/tmp/dot-channel-video-tools/ffmpeg" : "ffmpeg");
const FFPROBE = process.env.DOT_FFPROBE || (FFMPEG.includes(path.sep) ? path.join(path.dirname(FFMPEG), "ffprobe") : "ffprobe");
// The film lays out at 1920×1080 and is drawn at twice that density: true UHD, never an upscale.
const WIDTH = 1920;
const HEIGHT = 1080;
const DENSITY = Number(option("density", "2"));
const PIXEL_WIDTH = WIDTH * DENSITY;
const PIXEL_HEIGHT = HEIGHT * DENSITY;
const H264_LEVEL = DENSITY > 1 ? "5.1" : "4.2";
const OPENING_ONLY = arguments_.includes("--opening-only");
const STILLS_ONLY = arguments_.includes("--stills-only");
const SUFFIX = option("suffix", "revised-dark");
const REUSE_BODY = option("reuse-body", null);
// A narration run from scripts/film-voiceover.mjs: one take per on-screen line of the opening.
const VOICEOVER = option("voiceover", null);
const SCORE = option("score", "modern");
const PUBLISH_LUFS = Number(option("loudness", "-14"));
/** The keys sit well under the picture; under the author's voice they fall completely silent. */
const KEY_LEVEL = 0.5;
const KEY_UNDER_VOICE = 0;
const BELL_LEVEL = 0.7;
const BODY_START = Number(option("body-start", "30"));
const SAMPLE_TIMES = option("samples", null)?.split(",").map(Number) ?? null;
const POSTER_TIME = option("poster", null) === null ? null : Number(option("poster", null));
const EXCERPT_RAW = option("excerpt", null);
// `--excerpt=opening` exports exactly the trailer, however long its words make it.
const EXCERPT_OPENING = EXCERPT_RAW === "opening";
const EXCERPT = EXCERPT_RAW && !EXCERPT_OPENING ? EXCERPT_RAW.split(":").map(Number) : null;
const EXCERPT_NAME = option("excerpt-name", `dot-introduction-fullscreen-${SUFFIX}`);
// Segment cache and single-segment previews.
const CACHE = arguments_.includes("--no-cache") ? null : path.resolve(option("cache", path.join(ROOT, "artifacts/film-cache")));
const ONLY = option("only", null)?.split(",").map((part) => part.trim().toLowerCase()).filter(Boolean) ?? null;
const PROBE_EVERY = Number(option("probe-every", "1"));
const pageErrors = new WeakMap();
/** When each narrated word is said (from <voiceover>/words.json), so the subtitles land on the voice. */
let captionTimings = null;
assert.ok(Number.isFinite(PROBE_EVERY) && PROBE_EVERY > 0, "--probe-every must be a positive number of seconds");
assert.ok(Number.isInteger(FPS) && FPS >= 1 && FPS <= 60, "--fps must be an integer from 1 to 60");
assert.ok(["dark", "light"].includes(TONE), "--tone must be dark or light");
assert.ok(["modern", "drone"].includes(SCORE), "--score must be modern or drone");
assert.ok(Number.isFinite(PUBLISH_LUFS) && PUBLISH_LUFS >= -24 && PUBLISH_LUFS <= -10, "--loudness must be between -24 and -10 LUFS");
assert.ok(DENSITY === 1 || DENSITY === 2, "--density must be 1 or 2");
assert.ok(Number.isInteger(WORKERS) && WORKERS >= 1 && WORKERS <= 8, "--workers must be an integer from 1 to 8");
assert.match(SUFFIX, /^[a-z0-9-]+$/, "--suffix must contain lowercase letters, numbers, or hyphens");
assert.ok(Number.isFinite(BODY_START) && BODY_START >= 0, "--body-start must be nonnegative");
assert.ok(!REUSE_BODY || existsSync(REUSE_BODY), "--reuse-body must identify an existing local MP4");
assert.ok(!SAMPLE_TIMES || SAMPLE_TIMES.length === 9 && SAMPLE_TIMES.every((time) => Number.isFinite(time) && time >= 0), "--samples must contain nine nonnegative seconds");
assert.ok(POSTER_TIME === null || Number.isFinite(POSTER_TIME) && POSTER_TIME >= 0, "--poster must be nonnegative seconds");
assert.ok(!EXCERPT || EXCERPT.length === 2 && EXCERPT.every(Number.isFinite) && EXCERPT[0] >= 0 && EXCERPT[1] > EXCERPT[0], "--excerpt must be start:end seconds");
assert.match(EXCERPT_NAME, /^[a-z0-9-]+$/, "--excerpt-name must be a simple filename stem");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(new globalThis.URL(URL).hostname), "The draft exporter only loads a local preview");

async function command(binary, args) {
  const child = spawn(binary, args, { stdio: ["ignore", "pipe", "pipe"] });
  let stdout = "";
  let stderr = "";
  child.stdout.on("data", (chunk) => { stdout += chunk; });
  child.stderr.on("data", (chunk) => { stderr += chunk; });
  const [code] = await once(child, "close");
  assert.equal(code, 0, `${binary} failed: ${stderr.slice(-5000)}`);
  return { stdout, stderr };
}

/**
 * A narrated film is brought to --loudness (default -14 LUFS, the level YouTube plays as is),
 * with a true-peak ceiling; the limiter only catches rare peaks.
 */
async function levelForPublishing(file, temporary) {
  const measure = async (input) => {
    const { stderr } = await command(FFMPEG, ["-hide_banner", "-nostats", "-i", input, "-af", "ebur128=peak=true", "-f", "null", "-"]);
    return Number(stderr.match(/I:\s+(-?[\d.]+) LUFS/g).at(-1).match(/-?[\d.]+/)[0]);
  };
  const before = await measure(file);
  const leveled = path.join(temporary, "leveled.wav");
  await command(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-i", file, "-af", `volume=${(PUBLISH_LUFS - before).toFixed(2)}dB,alimiter=limit=0.89:level=false`, "-c:a", "pcm_s16le", "-ar", "48000", leveled]);
  await rename(leveled, file);
  const after = await measure(file);
  console.log(`Loudness: ${before.toFixed(1)} → ${after.toFixed(1)} LUFS`);
  return { before, after };
}

/** The voice sits at its mastered loudness, above everything else. */
const VOICE_GAIN = 0.95;

/**
 * Each take starts as its line begins typing, so the voice and the words arrive together.
 * Every take must match a line exactly and end before the next line begins.
 */
async function loadVoiceover(directory, lines, temporary) {
  const { lines: takes } = JSON.parse(await readFile(path.join(directory, "manifest.json"), "utf8"));
  const placed = [];
  for (const take of takes) {
    const index = lines.findIndex((line) => line.text === take.text);
    assert.ok(index >= 0, `The narration's line is not in the film: "${take.text}"`);
    const line = lines[index];
    const raw = path.join(temporary, `voice-${index}.f32`);
    await command(FFMPEG, ["-hide_banner", "-loglevel", "error", "-y", "-i", path.join(directory, take.file), "-ac", "1", "-ar", "48000", "-f", "f32le", raw]);
    const bytes = await readFile(raw);
    const samples = new Float32Array(bytes.buffer, bytes.byteOffset, bytes.length / 4);
    const at = line.start + VOICE_DELAY_SECONDS;
    const next = lines[index + 1];
    const limit = next && next.start > line.start ? next.start : line.until + 1;
    assert.ok(at + samples.length / 48000 <= limit + 0.05, `"${take.text}" runs ${(at + samples.length / 48000 - limit).toFixed(2)}s into the next line`);
    placed.push({ at, samples });
  }
  const missing = lines.filter((line) => !takes.some((take) => take.text === line.text)).map((line) => line.text);
  if (missing.length) console.log(`Not narrated: ${missing.join(" | ")}`);
  return placed;
}

async function preparePage(context) {
  const page = await context.newPage();
  const errors = [];
  pageErrors.set(page, errors);
  page.on("pageerror", (error) => { errors.push(error.message); });
  await page.goto(URL, { waitUntil: "networkidle" });
  await page.waitForFunction(() => Boolean(window.__DOT_DARK_FILM_PREVIEW__?.renderAt));
  await page.evaluate(() => document.fonts.ready);
  await provideCaptionTimings(page);
  const box = await page.locator("[data-dark-film-render]").boundingBox();
  assert.ok(box && Math.abs(box.width - WIDTH) < 0.1 && Math.abs(box.height - HEIGHT) < 0.1, `Expected a ${WIDTH}×${HEIGHT} render stage; received ${JSON.stringify(box)}`);
  assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= WIDTH && box.y + box.height <= HEIGHT, "The render stage must fit the viewport without scrolling");
  return page;
}

async function provideCaptionTimings(page) {
  if (captionTimings) await page.evaluate((timings) => window.__DOT_DARK_FILM_PREVIEW__.setCaptionTimings(timings), captionTimings);
}

async function frame(page, seconds, quality = 96) {
  // The dev server can reload the preview mid-render; wait for it to return and redraw.
  for (let attempt = 0; ; attempt++) {
    try {
      await page.evaluate(async (time) => {
        await window.__DOT_DARK_FILM_PREVIEW__.renderAt(time);
        await document.fonts.ready;
      }, seconds);
      break;
    } catch (error) {
      if (attempt >= 3 || !/Execution context was destroyed|navigation|renderAt/i.test(String(error?.message))) throw error;
      console.log(`Preview reloaded at ${seconds.toFixed(2)}s; waiting and redrawing.`);
      await page.waitForLoadState("networkidle");
      await page.waitForFunction(() => Boolean(window.__DOT_DARK_FILM_PREVIEW__?.renderAt), null, { timeout: 60000 });
      await page.evaluate(() => document.fonts.ready);
      await provideCaptionTimings(page);
    }
  }
  assert.deepEqual(pageErrors.get(page), [], "The preview must render without browser errors");
  return page.screenshot({ type: "jpeg", quality, clip: { x: 0, y: 0, width: WIDTH, height: HEIGHT }, caret: "hide" });
}

/**
 * Deterministic PCM version of the player's typewriter palette. Rendering a small
 * click/knock for each key avoids a minutes-long native audio graph with thousands
 * of still-connected filters. The same key times and 65 ms spacing are retained.
 */
async function typewriterAudio(_page, file, duration, openingSeconds, keystrokes, trailer, segments, voice = null) {
  const rate = 48000;
  const count = Math.ceil(duration * rate);
  const mix = new Float32Array(count);
  // The keys are mixed apart, so they can sit lower than the score and duck under the voice.
  const keys = new Float32Array(count);
  let seed = 0x444f5446;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const noise = new Float32Array(Math.floor(rate * 0.06));
  for (let i = 0; i < noise.length; i++) noise[i] = (random() * 2 - 1) * (1 - i / noise.length) ** 2;
  const tau = Math.PI * 2;
  const ramp = (from, to, t, end) => from * Math.exp(Math.log(to / from) * Math.min(1, t / end));
  const masterGain = 0.62;
  let lastKey = -Infinity;
  let soundedKeys = 0;
  let openingSoundedKeys = 0;
  for (const { at, kind } of keystrokes) {
    if (at < 0 || at >= duration) continue;
    const start = Math.round(at * rate);
    if (kind === "bell") {
      for (const [frequency, level] of [[2093, 0.09], [3136, 0.03], [4186, 0.035]]) {
        const length = Math.min(count - start, Math.ceil(rate * 1.15));
        for (let i = 0; i < length; i++) {
          const t = i / rate;
          const gain = t < 0.006 ? ramp(0.0001, level, t, 0.006) : ramp(level, 0.0001, t - 0.006, 1.094);
          mix[start + i] += BELL_LEVEL * masterGain * gain * Math.sin(tau * frequency * t);
        }
      }
      continue;
    }
    if (at - lastKey < 0.065) continue;
    lastKey = at;
    soundedKeys++;
    if (at < openingSeconds) openingSoundedKeys++;
    const space = kind === "space";
    const playback = 0.9 + random() * 0.25;
    const frequency = (space ? 1300 : 2600) + random() * 600;
    const initialBar = space ? 0.55 : 0.38 + random() * 0.15;
    const initialKnock = space ? 120 : 170 + random() * 30;
    const omega = tau * frequency / rate;
    const alpha = Math.sin(omega) / (2 * 1.4);
    const a0 = 1 + alpha;
    const b0 = alpha / a0;
    const b2 = -b0;
    const a1 = -2 * Math.cos(omega) / a0;
    const a2 = (1 - alpha) / a0;
    let x1 = 0;
    let x2 = 0;
    let y1 = 0;
    let y2 = 0;
    let phase = 0;
    const length = Math.min(count - start, Math.ceil(rate * 0.07));
    for (let i = 0; i < length; i++) {
      const t = i / rate;
      const position = i * playback;
      const base = Math.floor(position);
      const blend = position - base;
      const source = base + 1 < noise.length ? noise[base] * (1 - blend) + noise[base + 1] * blend : 0;
      const filtered = b0 * source + b2 * x2 - a1 * y1 - a2 * y2;
      x2 = x1; x1 = source; y2 = y1; y1 = filtered;
      const bar = filtered * ramp(initialBar, 0.001, t, space ? 0.06 : 0.035);
      let knock = 0;
      if (t < 0.06) {
        phase += tau * ramp(initialKnock, 60, t, 0.04) / rate;
        const triangle = 2 / Math.PI * Math.asin(Math.sin(phase));
        knock = triangle * ramp(space ? 0.26 : 0.14, 0.001, t, 0.05);
      }
      keys[start + i] += masterGain * (bar + knock);
    }
  }
  // The score is built apart, given a room to sound in, then laid under everything else.
  const score = new Float32Array(count);
  const scored = addHeartbeats(score, rate, count, trailer);
  const room = hall(score, rate);
  for (let i = 0; i < count; i++) mix[i] += 0.78 * score[i] + SCORE_REVERB * room[i];
  // Normalize once, here, so the published file needs no separate volume pass.
  // The level is set as before, by the full-strength keys, so lowering them lowers only them.
  let rawPeak = 0;
  for (let i = 0; i < count; i++) rawPeak = Math.max(rawPeak, Math.abs(mix[i] + keys[i]));
  const loudness = rawPeak > 0 ? 0.5 / rawPeak : 1;
  const keyGain = new Float32Array(count).fill(KEY_LEVEL);
  let voiced = 0;
  if (voice) {
    for (const { at, samples } of voice) {
      const start = Math.round(at * rate);
      const end = Math.min(count, start + samples.length);
      // Duck the keys from just before the voice until just after it, with short ramps.
      const ramp = Math.round(0.15 * rate);
      for (let i = Math.max(0, start - ramp); i < Math.min(count, end + ramp); i++) {
        const edge = Math.min(1, (i - (start - ramp)) / ramp, ((end + ramp) - i) / ramp);
        keyGain[i] = Math.min(keyGain[i], KEY_LEVEL + (KEY_UNDER_VOICE - KEY_LEVEL) * Math.max(0, edge));
      }
      voiced++;
    }
  }
  if (voice) keyGain.fill(0, 0, Math.min(count, Math.round(openingSeconds * rate)));
  for (let i = 0; i < count; i++) mix[i] = loudness * (mix[i] + keyGain[i] * keys[i]);
  // The score is set at its own level, beneath the voice, and gives way to it. The modern score is
  // stereo (film-score-modern.mjs); the v18 drone (film-score.mjs) is mono and kept for --score=drone.
  let scoreLeft = null;
  let scoreRight = null;
  if (SCORE === "drone") {
    const drone = renderDrone({ rate, count, keyframes: droneKeyframes({ shots: trailer.shots, segments, openingSeconds }), voice });
    const droneRoom = hall(drone, rate);
    for (let i = 0; i < count; i++) mix[i] += 0.85 * drone[i] + DRONE_REVERB * droneRoom[i];
  } else {
    ({ left: scoreLeft, right: scoreRight } = renderModernScore({ rate, count, keyframes: scoreKeyframes({ shots: trailer?.shots, segments, openingSeconds }), voice }));
  }
  const channels = scoreLeft ? 2 : 1;
  const sample = (channel, i) => mix[i] + (channel === 0 ? scoreLeft?.[i] ?? 0 : scoreRight?.[i] ?? 0);
  if (voice) {
    for (const { at, samples } of voice) {
      const start = Math.round(at * rate);
      for (let i = 0; i < samples.length && start + i < count; i++) mix[start + i] += VOICE_GAIN * samples[i];
    }
    // Keep headroom over the voice's own true-peak limit.
    let mixed = 0;
    for (let i = 0; i < count; i++) for (let channel = 0; channel < channels; channel++) mixed = Math.max(mixed, Math.abs(sample(channel, i)));
    if (mixed > 0.9) {
      const scale = 0.9 / mixed;
      for (let i = 0; i < count; i++) {
        mix[i] *= scale;
        if (scoreLeft) { scoreLeft[i] *= scale; scoreRight[i] *= scale; }
      }
    }
  }
  const frameBytes = 2 * channels;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0); header.writeUInt32LE(36 + count * frameBytes, 4); header.write("WAVE", 8);
  header.write("fmt ", 12); header.writeUInt32LE(16, 16); header.writeUInt16LE(1, 20); header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(rate, 24); header.writeUInt32LE(rate * frameBytes, 28); header.writeUInt16LE(frameBytes, 32); header.writeUInt16LE(16, 34);
  header.write("data", 36); header.writeUInt32LE(count * frameBytes, 40);
  const output = await open(file, "w");
  let peak = 0;
  let openingPeak = 0;
  try {
    await output.write(header);
    for (let at = 0; at < count; at += 262144) {
      const length = Math.min(262144, count - at);
      const pcm = Buffer.allocUnsafe(length * frameBytes);
      for (let i = 0; i < length; i++) {
        for (let channel = 0; channel < channels; channel++) {
          const value = sample(channel, at + i);
          peak = Math.max(peak, Math.abs(value));
          if (at + i < openingSeconds * rate) openingPeak = Math.max(openingPeak, Math.abs(value));
          pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, value)) * 32767), i * frameBytes + channel * 2);
        }
      }
      await output.write(pcm);
    }
  } finally { await output.close(); }
  assert.ok(openingPeak > 0.05, `The revised opening must have audible sound (received openingPeak=${openingPeak})`);
  assert.ok(peak < 0.92, `The mix needs headroom: ${peak}`);
  if (voice) console.log(`Voice: ${voiced} narrated lines`);
  console.log(`Score: ${SCORE} (${channels === 2 ? "stereo" : "mono"})`);
  console.log(`Audio: ${soundedKeys} soft keys (${openingSoundedKeys} in opening); score ${scored ? "on" : "off"}; openingPeak ${openingPeak.toFixed(4)}; peak ${peak.toFixed(4)}`);
  return { sampleRate: rate, soundedKeys, openingSoundedKeys, scored, peak, openingPeak };
}

/** How much of the score's room is heard: enough for space, not enough to blur. */
const SCORE_REVERB = 0.55;
/** The drone's room: enough to make it a space rather than a tone. */
const DRONE_REVERB = 0.5;

/**
 * A plain, deterministic hall (Freeverb's comb and all-pass network, mono): the same room on
 * every export, so the score has space around it rather than sounding like test tones.
 */
function hall(input, rate) {
  const scale = rate / 44100;
  const combs = [1116, 1188, 1277, 1356, 1422, 1491, 1557, 1617].map((length) => ({ buffer: new Float32Array(Math.round(length * scale)), index: 0, store: 0 }));
  const passes = [556, 441, 341, 225].map((length) => ({ buffer: new Float32Array(Math.round(length * scale)), index: 0 }));
  const feedback = 0.86;
  const damp = 0.3;
  const output = new Float32Array(input.length);
  for (let i = 0; i < input.length; i++) {
    const x = input[i] * 0.015;
    let sum = 0;
    for (const comb of combs) {
      const y = comb.buffer[comb.index];
      comb.store = y * (1 - damp) + comb.store * damp;
      comb.buffer[comb.index] = x + comb.store * feedback;
      if (++comb.index >= comb.buffer.length) comb.index = 0;
      sum += y;
    }
    for (const pass of passes) {
      const held = pass.buffer[pass.index];
      pass.buffer[pass.index] = sum + held * 0.5;
      if (++pass.index >= pass.buffer.length) pass.index = 0;
      sum = held - sum;
    }
    output[i] = sum;
  }
  return output;
}

/**
 * A heartbeat under the question of what it would mean to develop: a low "lub" and a softer
 * "dub", fading as the senses take over. The rest of the soundtrack is the drone (film-score.mjs).
 */
function addHeartbeats(mix, rate, count, trailer) {
  if (!trailer?.shots?.length) return false;
  const turn = trailer.shots.find((shot) => shot.kind === "turn");
  assert.ok(turn, "The heartbeat needs the turn shot");
  const tau = Math.PI * 2;
  const smooth = (t, a, b) => {
    const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  for (const beat of trailer.heartbeats) {
    const fade = 1 - 0.6 * smooth(beat, turn.end - 4, turn.end);
    for (const [hit, level, from, to] of [[beat, 0.42, 62, 38], [beat + 0.3, 0.26, 70, 44]]) {
      const start = Math.round(hit * rate);
      const length = Math.min(count - start, Math.ceil(rate * 0.24));
      let phase = 0;
      for (let i = 0; i < length; i++) {
        const t = i / rate;
        phase += tau * (to + (from - to) * Math.exp(-t * 22)) / rate;
        const envelope = Math.min(1, t / 0.008) * Math.exp(-t * 17);
        mix[start + i] += level * fade * envelope * Math.sin(phase);
      }
    }
  }
  return true;
}

async function contactSheet(context, page, openingSeconds, duration, trailer) {
  // By default, sample each trailer shot as its words are fully on screen.
  const times = SAMPLE_TIMES ?? (trailer?.shots?.length
    ? trailer.shots.map((shot) => Number((shot.start + 0.62 * (shot.end - shot.start)).toFixed(1)))
    : [3, 18, 28, 38, 48, 56, 80, 200, 345]);
  const poster = POSTER_TIME ?? (trailer?.shots?.length ? Number((trailer.shots.at(-1).end - 2).toFixed(1)) : 28);
  assert.ok([...times, poster].every((time) => time < duration), "Poster and sample times must fall within the film");
  const images = [];
  for (const time of times) images.push({ time, data: (await frame(page, time, 92)).toString("base64") });
  await writeFile(path.join(OUTPUT, `concept-film-poster-${SUFFIX}.jpg`), await frame(page, poster));
  const sheet = await context.newPage();
  try {
    await sheet.setViewportSize({ width: 1920, height: 1176 });
    await sheet.setContent(`<html><head><style>*{box-sizing:border-box}body{margin:0;background:#07100d;color:#cfdfd6;font:16px monospace}main{display:grid;grid-template-columns:repeat(3,640px)}figure{margin:0;border:1px solid #223c30}img{display:block;width:638px;height:359px}figcaption{height:31px;padding:6px 14px}</style></head><body><main>${images.map(({ time, data }) => `<figure><img src="data:image/jpeg;base64,${data}"><figcaption>${time.toFixed(1)}s · Revised dark draft</figcaption></figure>`).join("")}</main></body></html>`);
    await sheet.evaluate(() => Promise.all([...document.images].map((image) => image.decode())));
    const file = path.join(OUTPUT, `concept-film-contact-sheet-${SUFFIX}.jpg`);
    await sheet.screenshot({ path: file, type: "jpeg", quality: 94 });
    console.log(`Contact sheet: ${file}`);
  } finally { await sheet.close(); }
}

/** Encodes frames [startFrame, endFrame) to a video-only MP4 with the film's codec settings. */
async function encode(pages, startFrame, endFrame, target) {
  const child = spawn(FFMPEG, [
    "-hide_banner", "-loglevel", "error", "-y",
    "-f", "image2pipe", "-framerate", String(FPS), "-vcodec", "mjpeg", "-i", "pipe:0",
    "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-threads", "4", "-profile:v", "high", "-level:v", H264_LEVEL,
    "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
    "-video_track_timescale", String(FPS * 1000), "-an", "-movflags", "+faststart", target,
  ], { stdio: ["pipe", "ignore", "pipe"] });
  let errors = "";
  child.stderr.on("data", (chunk) => { errors = (errors + chunk).slice(-8000); });
  child.stdin.on("error", () => {});
  const done = once(child, "close");
  done.catch(() => {});
  const frames = endFrame - startFrame;
  const started = Date.now();
  try {
    for (let at = 0; at < frames; at += pages.length) {
      assert.equal(child.exitCode, null, `Encoder stopped early: ${errors}`);
      const count = Math.min(pages.length, frames - at);
      const batch = await Promise.all(Array.from({ length: count }, (_, index) => frame(pages[index], (startFrame + at + index) / FPS)));
      for (const image of batch) {
        if (!child.stdin.write(image)) await Promise.race([
          once(child.stdin, "drain"),
          done.then(([code]) => { throw new Error(`Encoder stopped while receiving frames (${code}): ${errors}`); }),
        ]);
      }
      if (at % (FPS * 10) < pages.length) {
        const elapsed = (Date.now() - started) / 1000;
        console.log(`  ${((startFrame + at) / FPS).toFixed(1)}s of ${(endFrame / FPS).toFixed(1)}s (${(at / Math.max(elapsed, 0.001)).toFixed(1)} frames/sec)`);
      }
    }
    child.stdin.end();
    const [code] = await done;
    assert.equal(code, 0, `Encoding failed: ${errors}`);
    return frames;
  } catch (error) {
    child.kill("SIGTERM");
    throw error;
  }
}

/**
 * The film cut into the segments the preview reports, on exact frame boundaries, up to
 * `captured` seconds. Each segment is rendered and cached on its own.
 */
function buildSegments(info, captured) {
  const total = Math.ceil(captured * FPS);
  const segments = [];
  for (const segment of info.segments) {
    if (segment.start >= captured) break;
    const startFrame = Math.round(segment.start * FPS);
    const endFrame = Math.min(total, Math.round(segment.end * FPS));
    if (endFrame <= startFrame) continue;
    segments.push({ ...segment, startFrame, endFrame });
  }
  assert.ok(segments.length && segments[0].startFrame === 0, "The first segment must start at the first frame");
  segments.forEach((segment, index) => {
    if (index) assert.equal(segment.startFrame, segments[index - 1].endFrame, `Segment ${segment.id} must begin where ${segments[index - 1].id} ends`);
  });
  assert.equal(segments.at(-1).endFrame, total, "The segments must cover every frame");
  return segments;
}

/**
 * What a segment looks like, as a key: a probe frame every PROBE_EVERY seconds plus its last frame,
 * hashed with the export settings. Two renders that draw the same probes are the same segment,
 * whichever source file changed in between.
 */
async function segmentKey(pages, segment) {
  const step = Math.max(1, Math.round(PROBE_EVERY * FPS));
  const probes = [];
  for (let at = segment.startFrame; at < segment.endFrame; at += step) probes.push(at);
  if (probes.at(-1) !== segment.endFrame - 1) probes.push(segment.endFrame - 1);
  const hashes = [];
  for (let i = 0; i < probes.length; i += pages.length) {
    const batch = await Promise.all(probes.slice(i, i + pages.length).map((at, k) => frame(pages[k], at / FPS, 80)));
    for (const image of batch) hashes.push(createHash("sha256").update(image).digest("hex"));
  }
  const settings = { v: 1, tone: TONE, density: DENSITY, fps: FPS, width: PIXEL_WIDTH, height: PIXEL_HEIGHT, captions: VOICEOVER ? "spoken" : "typed", start: segment.startFrame, end: segment.endFrame, hashes };
  return createHash("sha256").update(JSON.stringify(settings)).digest("hex").slice(0, 24);
}

/** Renders the segments that are not cached, and returns every segment's video file in order. */
async function renderSegments(pages, segments, temporary) {
  if (CACHE) await mkdir(path.join(CACHE, "segments"), { recursive: true });
  const files = [];
  let hits = 0;
  for (const segment of segments) {
    const key = CACHE ? await segmentKey(pages, segment) : null;
    const cached = key ? path.join(CACHE, "segments", `${key}.mp4`) : null;
    const seconds = `${(segment.startFrame / FPS).toFixed(1)}–${(segment.endFrame / FPS).toFixed(1)}s`;
    let file = cached;
    if (cached && existsSync(cached)) {
      hits++;
      console.log(`Cached:  ${segment.id} (${seconds})`);
    } else {
      file = cached ?? path.join(temporary, `segment-${segment.id}.mp4`);
      console.log(`Render:  ${segment.id} (${seconds})`);
      const partial = `${file}.part.mp4`;
      await encode(pages, segment.startFrame, segment.endFrame, partial);
      await rename(partial, file);
      if (cached) await writeFile(`${cached}.json`, `${JSON.stringify({ id: segment.id, label: segment.label, start: segment.start, end: segment.end, frames: segment.endFrame - segment.startFrame, suffix: SUFFIX, renderedAt: new Date().toISOString() }, null, 2)}\n`);
    }
    files.push({ segment, file });
  }
  console.log(`Segments: ${files.length} · ${hits} reused · ${files.length - hits} rendered`);
  return files;
}

/** Joins the segments without re-encoding and lays the complete audio timeline under them. */
async function stitch(files, audio, duration, target, temporary) {
  const list = path.join(temporary, "segments.txt");
  await writeFile(list, `${files.map((file) => `file '${file.replace(/'/g, "'\\''")}'`).join("\n")}\n`);
  await command(FFMPEG, [
    "-hide_banner", "-loglevel", "error", "-y", "-f", "concat", "-safe", "0", "-i", list, "-i", audio,
    "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2",
    "-t", String(duration), "-movflags", "+faststart", target,
  ]);
}

async function inspect(file, duration) {
  const { stdout } = await command(FFPROBE, ["-v", "error", "-show_entries", "format=duration:stream=codec_name,codec_type,width,height,r_frame_rate,nb_frames", "-of", "json", file]);
  const metadata = JSON.parse(stdout);
  const video = metadata.streams.find((stream) => stream.codec_type === "video");
  const audio = metadata.streams.find((stream) => stream.codec_type === "audio");
  assert.ok(video?.codec_name === "h264" && video.width === PIXEL_WIDTH && video.height === PIXEL_HEIGHT, `The output must be H.264 at ${PIXEL_WIDTH}×${PIXEL_HEIGHT}`);
  assert.equal(video.r_frame_rate, `${FPS}/1`);
  assert.equal(Number(video.nb_frames), Math.ceil(duration * FPS));
  assert.equal(audio?.codec_name, "aac");
  assert.ok(Math.abs(Number(metadata.format.duration) - duration) <= 1 / FPS + 0.01);
  const bytes = await readFile(file);
  const moov = bytes.indexOf(Buffer.from("moov"));
  const mdat = bytes.indexOf(Buffer.from("mdat"));
  assert.ok(moov >= 0 && mdat > moov, "The MP4 must support faststart");
  return { ...metadata, sha256: createHash("sha256").update(bytes).digest("hex") };
}

async function publish(source, destination) {
  const ready = `${destination}.ready`;
  await copyFile(source, ready);
  await rename(ready, destination);
}

async function exportExcerpt(opening, openingSeconds) {
  const range = EXCERPT ?? (EXCERPT_OPENING ? [0, openingSeconds] : null);
  if (!range) return null;
  const [start, end] = range;
  assert.ok(end <= openingSeconds, "The excerpt must fall within the newly captured opening");
  const duration = end - start;
  const file = path.join(OUTPUT, `${EXCERPT_NAME}.mp4`);
  await command(FFMPEG, [
    "-hide_banner", "-loglevel", "error", "-y", "-ss", String(start), "-i", opening,
    "-t", String(duration), "-frames:v", String(Math.ceil(duration * FPS)), "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-threads", "4",
    "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
    "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", "-movflags", "+faststart", file,
  ]);
  const metadata = await inspect(file, duration);
  await command(FFMPEG, ["-v", "error", "-threads", "2", "-i", file, "-f", "null", "-"]);
  const result = { ...metadata, file, startSeconds: start, duration, frames: Math.ceil(duration * FPS), decode: "passed" };
  await writeFile(path.join(OUTPUT, `${EXCERPT_NAME}.json`), `${JSON.stringify(result, null, 2)}\n`);
  console.log(`Review excerpt ready and decoded: ${file}`);
  return result;
}

await mkdir(OUTPUT, { recursive: true });
const temporary = await mkdtemp(path.join(os.tmpdir(), "dot-dark-film-render-"));
const browser = await chromium.launch({ headless: true });
try {
  const context = await browser.newContext({ viewport: { width: WIDTH, height: HEIGHT }, deviceScaleFactor: DENSITY, colorScheme: TONE, reducedMotion: "no-preference", serviceWorkers: "block" });
  const page = await preparePage(context);
  const info = await page.evaluate(() => {
    const { duration, openingSeconds, keystrokes, trailer, segments } = window.__DOT_DARK_FILM_PREVIEW__;
    return { duration, openingSeconds, keystrokes, trailer, segments };
  });
  assert.ok(Number.isFinite(info.duration) && info.duration > info.openingSeconds && info.openingSeconds > 0);
  assert.ok(Array.isArray(info.segments) && info.segments.length > 1, "The preview must report the film's segments");
  assert.ok(info.keystrokes.every(({ at, kind }, i) => Number.isFinite(at) && at > 0 && at < info.duration && ["key", "space", "bell"].includes(kind) && (i === 0 || info.keystrokes[i - 1].at <= at)), "Preview keys must be sorted and span the film");
  if (VOICEOVER) {
    captionTimings = await loadNarrationWordTimings(VOICEOVER, info.trailer.lines);
    if (captionTimings) {
      await provideCaptionTimings(page);
      console.log(`Subtitles: word timings for ${Object.keys(captionTimings).length} of ${info.trailer.lines.length} narrated lines`);
    } else console.log("Subtitles: estimated timing (run scripts/transcribe-voiceover.py for the voice's own)");
  }
  console.log(`Trailer: ${info.openingSeconds.toFixed(1)}s · ${(info.trailer?.shots ?? []).map((shot) => `${shot.kind} ${shot.start.toFixed(1)}`).join(" · ")}`);
  if (!ONLY) await contactSheet(context, page, info.openingSeconds, info.duration, info.trailer);
  if (!STILLS_ONLY) {
    await command(FFMPEG, ["-version"]);
    await command(FFPROBE, ["-version"]);
    const duration = OPENING_ONLY ? info.openingSeconds : info.duration;
    const audio = path.join(temporary, "typewriter.wav");
    const voice = VOICEOVER ? await loadVoiceover(VOICEOVER, info.trailer.lines, temporary) : null;
    const audioMetadata = await typewriterAudio(page, audio, duration, info.openingSeconds, info.keystrokes, info.trailer, info.segments, voice);
    if (voice) audioMetadata.loudness = await levelForPublishing(audio, temporary);
    const pages = [page];
    for (let i = 1; i < WORKERS; i++) pages.push(await preparePage(context));
    const full = path.join(OUTPUT, `concept-film-full-16x9-${SUFFIX}.mp4`);
    const opening = path.join(OUTPUT, `concept-film-opening-16x9-${SUFFIX}.mp4`);
    const temporaryVideo = path.join(temporary, "revised-dark.mp4");
    const reuse = REUSE_BODY && !OPENING_ONLY;
    const capturedDuration = reuse ? info.openingSeconds : duration;
    const frameCount = Math.ceil(duration * FPS);
    const segments = buildSegments(info, capturedDuration);
    if (ONLY) {
      // One or a few segments, each to its own file with its slice of the audio: a one-minute look.
      const wanted = segments.filter((segment) => ONLY.some((want) => segment.id.toLowerCase() === want || segment.label.toLowerCase().includes(want)));
      assert.ok(wanted.length, `--only matched no segment. Ids: ${segments.map((segment) => segment.id).join(", ")}`);
      const files = await renderSegments(pages, wanted, temporary);
      for (const { segment, file } of files) {
        const out = path.join(OUTPUT, `concept-film-${segment.id}-${SUFFIX}.mp4`);
        const length = (segment.endFrame - segment.startFrame) / FPS;
        await command(FFMPEG, [
          "-hide_banner", "-loglevel", "error", "-y", "-i", file, "-ss", String(segment.startFrame / FPS), "-t", String(length), "-i", audio,
          "-map", "0:v:0", "-map", "1:a:0", "-c:v", "copy", "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", "-shortest", "-movflags", "+faststart", out,
        ]);
        await inspect(out, length);
        console.log(`Preview ready: ${out}`);
      }
    } else {
    const files = await renderSegments(pages, segments, temporary);
    await stitch(files.map(({ file }) => file), audio, capturedDuration, temporaryVideo, temporary);
    let metadata = await inspect(temporaryVideo, capturedDuration);
    const outputVideo = OPENING_ONLY ? opening : full;
    let openingMetadata = metadata;
    let reusedBody = null;
    let excerptMetadata = null;
    if (reuse) {
      // The new PCM track comes from the new timeline, never from an imprecise audio
      // stream cut. Only the old video after the exact body boundary is reused.
      const originalDuration = duration - info.openingSeconds + BODY_START;
      const sourceMetadata = await inspect(REUSE_BODY, originalDuration);
      reusedBody = { file: path.resolve(REUSE_BODY), startSeconds: BODY_START, newStartSeconds: info.openingSeconds, sourceSha256: sourceMetadata.sha256 };
      await publish(temporaryVideo, opening);
      await context.close();
      excerptMetadata = await exportExcerpt(opening, info.openingSeconds);
      console.log(`Joining ${info.openingSeconds}s opening with unchanged video from ${BODY_START}s; regenerating the complete audio timeline.`);
      const joined = path.join(temporary, "joined-dark.mp4");
      await command(FFMPEG, [
        "-hide_banner", "-loglevel", "error", "-y", "-i", temporaryVideo, "-i", REUSE_BODY, "-i", audio,
        "-filter_complex", `[0:v]setpts=PTS-STARTPTS[prefix];[1:v]trim=start=${BODY_START},setpts=PTS-STARTPTS[body];[prefix][body]concat=n=2:v=1:a=0,format=yuv420p[video]`,
        "-map", "[video]", "-map", "2:a:0", "-frames:v", String(frameCount), "-r", String(FPS),
        "-c:v", "libx264", "-preset", "fast", "-crf", "17", "-threads", "4", "-profile:v", "high", "-level:v", H264_LEVEL,
        "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2", "-t", String(duration), "-movflags", "+faststart", joined,
      ]);
      metadata = await inspect(joined, duration);
      await publish(joined, full);
    } else {
      await publish(temporaryVideo, outputVideo);
    }
    if (!OPENING_ONLY && !reuse) {
      // The standalone trailer: the opening, then straight to the film's closing mark.
      const cut = info.openingSeconds;
      const mark = info.trailer.closingMark;
      await command(FFMPEG, [
        "-hide_banner", "-loglevel", "error", "-y", "-i", full,
        "-filter_complex",
        `[0:v]trim=0:${cut},setpts=PTS-STARTPTS[a];[0:v]trim=start=${mark},setpts=PTS-STARTPTS[b];[a][b]concat=n=2:v=1:a=0[video];` +
        `[0:a]atrim=0:${cut},asetpts=PTS-STARTPTS,afade=t=out:st=${cut - 0.6}:d=0.6[x];[0:a]atrim=start=${mark},asetpts=PTS-STARTPTS[y];[x][y]concat=n=2:v=0:a=1[audio]`,
        "-map", "[video]", "-map", "[audio]", "-r", String(FPS),
        "-c:v", "libx264", "-preset", "fast", "-crf", "18", "-threads", "4", "-profile:v", "high", "-level:v", H264_LEVEL,
        "-pix_fmt", "yuv420p", "-color_primaries", "bt709", "-color_trc", "bt709", "-colorspace", "bt709",
        "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", opening,
      ]);
      openingMetadata = await inspect(opening, info.openingSeconds + info.duration - info.trailer.closingMark);
    }
    if (!reuse) excerptMetadata = await exportExcerpt(opening, info.openingSeconds);
    await writeFile(path.join(OUTPUT, `concept-film-${SUFFIX}.json`), `${JSON.stringify({ draft: true, duration, openingSeconds: info.openingSeconds, width: PIXEL_WIDTH, height: PIXEL_HEIGHT, fps: FPS, frames: frameCount, audio: audioMetadata, reusedBody, excerpt: excerptMetadata, video: metadata, opening: openingMetadata, full: OPENING_ONLY ? null : full, openingFile: opening }, null, 2)}\n`);
    console.log(`Finished: ${outputVideo}\nOpening: ${opening}`);
    }
  }
} finally {
  await browser.close();
  await rm(temporary, { recursive: true, force: true });
}
