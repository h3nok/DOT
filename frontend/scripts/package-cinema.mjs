#!/usr/bin/env node
/**
 * Packages mezzanine film masters into immutable first-party streaming bundles (ADR-0070):
 *   media/packaged/films/<slug>/v<version>/
 *     manifest.json       — release metadata, chapters, dimensions, streams
 *     poster.webp         — instant-paint poster (<120 KB)
 *     master.m3u8         — adaptive fMP4 HLS multivariant playlist (1080p / 720p / 480p)
 *     1080p/ 720p/ 480p/  — 4s fMP4 (.m4s) segments + playlist.m3u8
 *     stream-1080p.mp4    — fast-start byte-range streaming MP4 (-16 LUFS normalized)
 *     stream-720p.mp4     — fast-start mobile/save-data MP4
 *     captions.en.vtt     — WebVTT subtitles converted from .srt when available
 *     chapters.vtt        — WebVTT chapter track when chapters exist
 *
 * Also mirrors lightweight posters and WebVTT files (<30 KB) into `public/cinema/<slug>/`
 * so static prerendered pages, OpenGraph previews, and captions work offline and in CI.
 *
 * Usage:
 *   node scripts/package-cinema.mjs
 *   node scripts/package-cinema.mjs --slug the-missing-witness --force
 */
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = path.resolve(HERE, "..");
const REPO_ROOT = path.resolve(FRONTEND_ROOT, "..");
const MEDIA_FILMS = path.join(REPO_ROOT, "media", "films");
const LAUNCH_DIR = path.join(os.homedir(), "Pictures", "dot-youtube-drafts", "Launch");
const PACKAGED_ROOT = path.join(REPO_ROOT, "media", "packaged", "films");
const PUBLIC_CINEMA = path.join(FRONTEND_ROOT, "public", "cinema");

function resolveFfmpeg() {
  const candidates = [
    process.env.FFMPEG_BIN,
    path.join(os.homedir(), ".cache", "ffmpeg-bin", "ffmpeg"),
    "/usr/local/bin/ffmpeg",
    "/usr/bin/ffmpeg",
  ].filter(Boolean);
  for (const bin of candidates) {
    if (existsSync(bin)) return bin;
  }
  const probe = spawnSync("ffmpeg", ["-version"], { encoding: "utf8" });
  if (probe.status === 0) return "ffmpeg";
  throw new Error("Could not find ffmpeg binary. Set FFMPEG_BIN or install ffmpeg.");
}

function pickExisting(paths) {
  for (const candidate of paths) {
    if (candidate && existsSync(candidate)) return candidate;
  }
  return null;
}

const SOURCES = [
  {
    slug: "digital-organism-theory",
    version: 1,
    title: "Digital Organism Theory — The Observer Belongs in the Inquiry",
    durationSeconds: 74,
    width: 1920,
    height: 960,
    posterSecond: 14.5,
    videoCandidates: [
      path.join(LAUNCH_DIR, "10-DOT-Channel-Trailer-4K.mp4"),
      path.join(MEDIA_FILMS, "DOT-trailer.mp4"),
    ],
    srtCandidates: [path.join(LAUNCH_DIR, "00-First-Conversation", "10-DOT.en.srt")],
    posterCandidates: [path.join(LAUNCH_DIR, "10-DOT-Cover.jpg")],
    chapters: [],
  },
  {
    slug: "the-american-millennial-manifesto",
    version: 1,
    title: "The American Millennial Manifesto — When Did You Learn to Silence Yourself?",
    durationSeconds: 80,
    width: 1920,
    height: 960,
    posterSecond: 19.0,
    videoCandidates: [
      path.join(LAUNCH_DIR, "11-AMM-Channel-Trailer-4K.mp4"),
      path.join(MEDIA_FILMS, "AMM-trailer.mp4"),
    ],
    srtCandidates: [path.join(LAUNCH_DIR, "00-First-Conversation", "11-AMM.en.srt")],
    posterCandidates: [path.join(LAUNCH_DIR, "11-AMM-Cover.jpg")],
    chapters: [],
  },
  {
    slug: "the-missing-witness",
    version: 18,
    title: "The Missing Witness",
    durationSeconds: 1190.5,
    width: 1920,
    height: 1080,
    posterSecond: 105.0,
    videoCandidates: [
      path.join(LAUNCH_DIR, "12-The-Missing-Witness.mp4"),
      path.join(MEDIA_FILMS, "The-Missing-Witness-v17.mp4"),
    ],
    srtCandidates: [
      path.join(LAUNCH_DIR, "12-Posting", "12-The-Missing-Witness.en.srt"),
    ],
    posterCandidates: [
      path.join(LAUNCH_DIR, "12-Posting", "12-The-Missing-Witness-Chair.jpg"),
    ],
    chapters: [
      { id: "prologue", start: 0, end: 73.33, title: "Prologue" },
      { id: "ch-01", start: 73.33, end: 236.13, title: "01 · The Apple and the Tree" },
      { id: "ch-02", start: 236.13, end: 353.04, title: "02 · The Second Bell" },
      { id: "ch-03", start: 353.04, end: 499.04, title: "03 · The 300,000-Year House" },
      { id: "ch-04", start: 499.04, end: 652.04, title: "04 · Whom We Protect" },
      { id: "ch-05", start: 652.04, end: 815.04, title: "05 · Halfway Through a Thought" },
      { id: "ch-06", start: 815.04, end: 1016.54, title: "06 · The Leech" },
      { id: "ch-07", start: 1016.54, end: 1190.5, title: "07 · Out of the Well" },
    ],
  },
  {
    slug: "who-are-you-becoming",
    version: 1,
    title: "Who Are You Becoming? — Thursday",
    durationSeconds: 256.17,
    width: 1920,
    height: 1080,
    posterSecond: 16.0,
    videoCandidates: [
      path.join(MEDIA_FILMS, "Who-Are-You-Becoming-Thursday.mp4"),
    ],
    srtCandidates: [
      path.join(MEDIA_FILMS, "Who-Are-You-Becoming-Thursday.en.srt"),
    ],
    posterCandidates: [],
    chapters: [],
  },
];

export function srtToWebVtt(srtText) {
  const normalized = srtText.replace(/\r\n/g, "\n").replace(/\r/g, "\n").trim();
  const blocks = normalized.split(/\n{2,}/);
  const cues = [];
  for (const block of blocks) {
    const lines = block.split("\n").map((line) => line.trimEnd());
    const timeIdx = lines.findIndex((line) => line.includes("-->"));
    if (timeIdx === -1) continue;
    const timing = lines[timeIdx].replace(/(\d{2}:\d{2}:\d{2}),(\d{3})/g, "$1.$2");
    const body = lines.slice(timeIdx + 1).join("\n").trim();
    if (!body) continue;
    cues.push(`${timing}\n${body}`);
  }
  return `WEBVTT\n\n${cues.join("\n\n")}\n`;
}

function formatVttTimestamp(seconds) {
  const totalMs = Math.max(0, Math.round(seconds * 1000));
  const hrs = Math.floor(totalMs / 3600000);
  const mins = Math.floor((totalMs % 3600000) / 60000);
  const secs = Math.floor((totalMs % 60000) / 1000);
  const ms = totalMs % 1000;
  return `${String(hrs).padStart(2, "0")}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(ms).padStart(3, "0")}`;
}

export function chaptersToWebVtt(chapters) {
  const cues = chapters.map(
    (ch) => `${formatVttTimestamp(ch.start)} --> ${formatVttTimestamp(ch.end)}\n${ch.title}`,
  );
  return `WEBVTT\n\n${cues.join("\n\n")}\n`;
}

function runFfmpeg(ffmpeg, args, label) {
  const res = spawnSync(ffmpeg, ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...args], {
    stdio: "inherit",
  });
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed during ${label} (exit ${res.status})`);
  }
}

function packageFilm(ffmpeg, item, { force = false } = {}) {
  const videoPath = pickExisting(item.videoCandidates);
  if (!videoPath) {
    console.warn(`[skip] ${item.slug}: no mezzanine video found`);
    return false;
  }

  const outDir = path.join(PACKAGED_ROOT, item.slug, `v${item.version}`);
  const pubDir = path.join(PUBLIC_CINEMA, item.slug);
  mkdirSync(outDir, { recursive: true });
  mkdirSync(pubDir, { recursive: true });

  const posterOut = path.join(outDir, "poster.webp");
  const pubPosterOut = path.join(pubDir, "poster.webp");
  const posterSource = pickExisting(item.posterCandidates);

  if (force || !existsSync(posterOut)) {
    if (posterSource) {
      runFfmpeg(
        ffmpeg,
        ["-i", posterSource, "-vf", `scale='min(1920,iw)':-2:flags=lanczos`, "-q:v", "82", posterOut],
        `${item.slug} poster`,
      );
    } else {
      runFfmpeg(
        ffmpeg,
        [
          "-ss",
          String(item.posterSecond),
          "-i",
          videoPath,
          "-frames:v",
          "1",
          "-vf",
          `scale='min(1920,iw)':-2:flags=lanczos`,
          "-q:v",
          "82",
          posterOut,
        ],
        `${item.slug} frame poster`,
      );
    }
  }
  copyFileSync(posterOut, pubPosterOut);

  const srtSource = pickExisting(item.srtCandidates);
  let hasCaptions = false;
  if (srtSource) {
    const vtt = srtToWebVtt(readFileSync(srtSource, "utf8"));
    writeFileSync(path.join(outDir, "captions.en.vtt"), vtt, "utf8");
    writeFileSync(path.join(pubDir, "captions.en.vtt"), vtt, "utf8");
    hasCaptions = true;
  }

  let hasChapters = false;
  if (item.chapters.length > 0) {
    const chVtt = chaptersToWebVtt(item.chapters);
    writeFileSync(path.join(outDir, "chapters.vtt"), chVtt, "utf8");
    writeFileSync(path.join(pubDir, "chapters.vtt"), chVtt, "utf8");
    hasChapters = true;
  }

  const mp41080 = path.join(outDir, "stream-1080p.mp4");
  const mp4720 = path.join(outDir, "stream-720p.mp4");
  const masterM3u8 = path.join(outDir, "master.m3u8");
  const audioFilter = "loudnorm=I=-16:TP=-1.5:LRA=14";

  if (force || !existsSync(mp41080)) {
    console.log(`[encode] ${item.slug} -> stream-1080p.mp4`);
    runFfmpeg(
      ffmpeg,
      [
        "-i",
        videoPath,
        "-vf",
        "scale='min(1920,iw)':-2:flags=lanczos,format=yuv420p",
        "-af",
        audioFilter,
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "20",
        "-maxrate",
        "5200k",
        "-bufsize",
        "10400k",
        "-g",
        "48",
        "-keyint_min",
        "48",
        "-sc_threshold",
        "0",
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-c:a",
        "aac",
        "-ar",
        "48000",
        "-b:a",
        "192k",
        "-movflags",
        "+faststart",
        mp41080,
      ],
      `${item.slug} 1080p MP4`,
    );
  }

  if (force || !existsSync(mp4720)) {
    console.log(`[encode] ${item.slug} -> stream-720p.mp4`);
    runFfmpeg(
      ffmpeg,
      [
        "-i",
        mp41080,
        "-vf",
        "scale='min(1280,iw)':-2:flags=lanczos,format=yuv420p",
        "-c:v",
        "libx264",
        "-preset",
        "veryfast",
        "-crf",
        "22",
        "-maxrate",
        "2400k",
        "-bufsize",
        "4800k",
        "-g",
        "48",
        "-keyint_min",
        "48",
        "-sc_threshold",
        "0",
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-c:a",
        "copy",
        "-movflags",
        "+faststart",
        mp4720,
      ],
      `${item.slug} 720p MP4`,
    );
  }

  if (force || !existsSync(masterM3u8)) {
    console.log(`[hls]    ${item.slug} -> adaptive fMP4 HLS (1080p / 720p)`);
    mkdirSync(path.join(outDir, "1080p"), { recursive: true });
    mkdirSync(path.join(outDir, "720p"), { recursive: true });

    // Segment the already-normalized keyframe-aligned 1080p and 720p streams via stream copy (zero re-encode!)
    runFfmpeg(
      ffmpeg,
      [
        "-i",
        mp41080,
        "-c",
        "copy",
        "-f",
        "hls",
        "-hls_time",
        "4",
        "-hls_playlist_type",
        "vod",
        "-hls_segment_type",
        "fmp4",
        "-hls_fmp4_init_filename",
        "init.mp4",
        "-hls_segment_filename",
        path.join(outDir, "1080p", "seg-%04d.m4s"),
        path.join(outDir, "1080p", "playlist.m3u8"),
      ],
      `${item.slug} 1080p HLS`,
    );

    runFfmpeg(
      ffmpeg,
      [
        "-i",
        mp4720,
        "-c",
        "copy",
        "-f",
        "hls",
        "-hls_time",
        "4",
        "-hls_playlist_type",
        "vod",
        "-hls_segment_type",
        "fmp4",
        "-hls_fmp4_init_filename",
        "init.mp4",
        "-hls_segment_filename",
        path.join(outDir, "720p", "seg-%04d.m4s"),
        path.join(outDir, "720p", "playlist.m3u8"),
      ],
      `${item.slug} 720p HLS`,
    );

    const h1080 = item.height;
    const w720 = 1280;
    const h720 = Math.round((1280 * item.height) / item.width / 2) * 2;
    const master = [
      "#EXTM3U",
      "#EXT-X-VERSION:7",
      "#EXT-X-INDEPENDENT-SEGMENTS",
      `#EXT-X-STREAM-INF:BANDWIDTH=5400000,AVERAGE-BANDWIDTH=3800000,RESOLUTION=${item.width}x${h1080},CODECS="avc1.640028,mp4a.40.2"`,
      "1080p/playlist.m3u8",
      `#EXT-X-STREAM-INF:BANDWIDTH=2600000,AVERAGE-BANDWIDTH=1800000,RESOLUTION=${w720}x${h720},CODECS="avc1.64001f,mp4a.40.2"`,
      "720p/playlist.m3u8",
      "",
    ].join("\n");
    writeFileSync(masterM3u8, master, "utf8");
  }

  const manifest = {
    schema: "dot.cinema.release.v1",
    slug: item.slug,
    version: item.version,
    title: item.title,
    durationSeconds: item.durationSeconds,
    width: item.width,
    height: item.height,
    poster: "poster.webp",
    hls: "master.m3u8",
    streams: {
      "1080p": "stream-1080p.mp4",
      "720p": "stream-720p.mp4",
    },
    captions: hasCaptions ? "captions.en.vtt" : null,
    chaptersVtt: hasChapters ? "chapters.vtt" : null,
    chapters: item.chapters,
    packagedAt: new Date().toISOString(),
  };
  writeFileSync(path.join(outDir, "manifest.json"), `${JSON.stringify(manifest, null, 2)}\n`, "utf8");
  console.log(`[ready]  ${item.slug} (v${item.version}) -> ${outDir}`);
  return true;
}

function main() {
  const args = process.argv.slice(2);
  const slugIdx = args.indexOf("--slug");
  const targetSlug = slugIdx >= 0 ? args[slugIdx + 1] : null;
  const force = args.includes("--force");
  const ffmpeg = resolveFfmpeg();

  const targets = targetSlug ? SOURCES.filter((item) => item.slug === targetSlug) : SOURCES;
  if (targets.length === 0) {
    throw new Error(`Unknown film slug: ${targetSlug}`);
  }

  let count = 0;
  for (const item of targets) {
    if (packageFilm(ffmpeg, item, { force })) count += 1;
  }
  console.log(`\nPackaged ${count} film release(s) into ${PACKAGED_ROOT}`);
  console.log("To sync to Cloudflare R2 / S3 CDN (media.dotheory.org):");
  console.log(`  rclone sync "${PACKAGED_ROOT}" r2:dotheory-media/films --header-upload "Cache-Control: public, max-age=31536000, immutable"`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
