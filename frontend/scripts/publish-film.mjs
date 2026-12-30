#!/usr/bin/env node
/**
 * Single-film dev-box packaging and publishing pipeline (ADR-0070).
 *
 * Unlike bulk folder sync, this script takes ONE explicit finished video master,
 * probes its dimensions/duration/embedded chapters, encodes -16 LUFS fast-start
 * MP4 + adaptive fMP4 HLS (1080p + 720p) + WebP poster + WebVTT captions into
 * an immutable versioned prefix (`films/<slug>/v<N>/`), optionally pushes ONLY
 * that versioned prefix to Cloudflare R2 / S3, and registers + publishes the
 * release (and optional surface placement slot) in FastAPI Orchestrator (`/v1/cinema`).
 *
 * Usage:
 *   pnpm --dir frontend cinema:publish /path/to/master.mp4 \
 *     --slug the-missing-witness \
 *     [--title "The Missing Witness"] \
 *     [--surface dot|amm|both] \
 *     [--kind "Visual essay"|"Trailer"|"Short story"] \
 *     [--captions /path/to/subs.srt] \
 *     [--poster /path/to/poster.jpg] \
 *     [--poster-at 14.5] \
 *     [--place dot_home|amm_home|book_one|academy_lead] \
 *     [--draft] \
 *     [--local-only]
 */
import { spawnSync } from "node:child_process";
import {
  cpSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { CINEMA_FILMS } from "../src/content/cinema/catalog.ts";
import { chaptersToWebVtt, srtToWebVtt } from "./package-cinema.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FRONTEND_ROOT = path.resolve(HERE, "..");
const REPO_ROOT = path.resolve(FRONTEND_ROOT, "..");
const PACKAGED_ROOT = path.join(REPO_ROOT, "media", "packaged", "films");
const PUBLIC_CINEMA = path.join(FRONTEND_ROOT, "public", "cinema");

const VALID_SLOTS = new Set(["dot_home", "amm_home", "book_one", "academy_lead"]);
const VALID_SURFACES = new Set(["dot", "amm", "both"]);
const VALID_KINDS = new Set(["Trailer", "Visual essay", "Short story"]);

export function parsePublishArgs(argv) {
  const opts = {
    videoPath: null,
    slug: null,
    title: null,
    lead: null,
    description: null,
    surface: null,
    kind: null,
    captionsPath: null,
    posterPath: null,
    posterSecond: null,
    place: null,
    publish: true,
    localOnly: false,
    version: null,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (!arg.startsWith("--") && !opts.videoPath) {
      opts.videoPath = arg;
      continue;
    }
    switch (arg) {
      case "--video":
        opts.videoPath = argv[++i] ?? null;
        break;
      case "--slug":
        opts.slug = (argv[++i] ?? "").trim().toLowerCase();
        break;
      case "--title":
        opts.title = argv[++i] ?? null;
        break;
      case "--lead":
        opts.lead = argv[++i] ?? null;
        break;
      case "--description":
        opts.description = argv[++i] ?? null;
        break;
      case "--surface":
        opts.surface = argv[++i] ?? null;
        break;
      case "--kind":
        opts.kind = argv[++i] ?? null;
        break;
      case "--captions":
        opts.captionsPath = argv[++i] ?? null;
        break;
      case "--poster":
        opts.posterPath = argv[++i] ?? null;
        break;
      case "--poster-at":
        opts.posterSecond = Number.parseFloat(argv[++i] ?? "");
        break;
      case "--place":
        opts.place = argv[++i] ?? null;
        break;
      case "--version":
        opts.version = Number.parseInt(argv[++i] ?? "", 10);
        break;
      case "--draft":
        opts.publish = false;
        break;
      case "--local-only":
        opts.localOnly = true;
        break;
      default:
        throw new Error(`Unknown argument: ${arg}`);
    }
  }

  if (!opts.videoPath) {
    throw new Error("Missing video path. Usage: pnpm cinema:publish <video.mp4> --slug <slug>");
  }
  if (!opts.slug || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(opts.slug)) {
    throw new Error("Provide a valid kebab-case --slug (e.g. --slug the-missing-witness).");
  }
  if (opts.place && !VALID_SLOTS.has(opts.place)) {
    throw new Error(
      `Invalid --place '${opts.place}'. Choose one of: ${[...VALID_SLOTS].join(", ")}`,
    );
  }
  if (opts.surface && !VALID_SURFACES.has(opts.surface)) {
    throw new Error(`Invalid --surface '${opts.surface}'. Choose dot, amm, or both.`);
  }
  if (opts.kind && !VALID_KINDS.has(opts.kind)) {
    throw new Error(
      `Invalid --kind '${opts.kind}'. Choose "Trailer", "Visual essay", or "Short story".`,
    );
  }
  return opts;
}

function resolveBinary(name) {
  const envKey = name === "ffmpeg" ? "FFMPEG_BIN" : "FFPROBE_BIN";
  const candidates = [
    process.env[envKey],
    path.join(os.homedir(), ".cache", "ffmpeg-bin", name),
    `/usr/local/bin/${name}`,
    `/usr/bin/${name}`,
  ].filter(Boolean);
  for (const bin of candidates) {
    if (existsSync(bin)) return bin;
  }
  const probe = spawnSync(name, ["-version"], { encoding: "utf8" });
  if (probe.status === 0) return name;
  throw new Error(`Could not find ${name}. Set ${envKey} or install ffmpeg.`);
}

export function extractProbeMetadata(ffprobeJson) {
  const streams = ffprobeJson?.streams ?? [];
  const videoStream = streams.find((s) => s.codec_type === "video");
  if (!videoStream) {
    throw new Error("Input file contains no video stream.");
  }
  const width = Number.parseInt(videoStream.width, 10) || 1920;
  const height = Number.parseInt(videoStream.height, 10) || 1080;
  const rawDur = ffprobeJson?.format?.duration ?? videoStream.duration ?? 60;
  const durationSeconds = Math.max(1, Math.round(Number.parseFloat(rawDur) * 100) / 100);

  const chapters = (ffprobeJson?.chapters ?? []).map((ch, idx) => {
    const start = Math.round(Number.parseFloat(ch.start_time ?? "0") * 100) / 100;
    const end = Math.max(
      start,
      Math.round(Number.parseFloat(ch.end_time ?? String(durationSeconds)) * 100) / 100,
    );
    const number = String(idx).padStart(2, "0");
    // Masters name chapters "01  Title · Subtitle"; the number is added back on display.
    const embedded = String(ch?.tags?.title ?? `Part ${idx + 1}`).trim();
    const unnumbered = embedded.replace(new RegExp(`^${number}\\s+(?:·\\s*)?`), "");
    const [title, ...rest] = unnumbered.split(" · ");
    const subtitle = rest.join(" · ").trim();
    return {
      id: `ch-${number}`,
      number,
      title: title.trim(),
      ...(subtitle ? { subtitle } : {}),
      start,
      end,
    };
  });

  return { width, height, durationSeconds, chapters };
}

function probeVideoFile(ffprobeBin, videoPath) {
  const res = spawnSync(
    ffprobeBin,
    [
      "-v",
      "quiet",
      "-print_format",
      "json",
      "-show_format",
      "-show_streams",
      "-show_chapters",
      videoPath,
    ],
    { encoding: "utf8" },
  );
  if (res.status !== 0 || !res.stdout) {
    throw new Error(`ffprobe could not inspect ${videoPath}`);
  }
  return extractProbeMetadata(JSON.parse(res.stdout));
}

function runFfmpeg(ffmpegBin, args, label) {
  const res = spawnSync(
    ffmpegBin,
    ["-nostdin", "-hide_banner", "-loglevel", "error", "-y", ...args],
    { stdio: "inherit" },
  );
  if (res.status !== 0) {
    throw new Error(`ffmpeg failed during ${label} (exit ${res.status})`);
  }
}

function nextLocalVersion(slug) {
  const slugDir = path.join(PACKAGED_ROOT, slug);
  if (!existsSync(slugDir)) return 1;
  let maxV = 0;
  for (const entry of readdirSync(slugDir)) {
    const m = /^v(\d+)$/.exec(entry);
    if (m) maxV = Math.max(maxV, Number.parseInt(m[1], 10));
  }
  return maxV + 1;
}

function buildAuthHeaders() {
  const headers = {};
  if (process.env.ORCHESTRATOR_BEARER_TOKEN) {
    headers.Authorization = `Bearer ${process.env.ORCHESTRATOR_BEARER_TOKEN.trim()}`;
  } else if (process.env.ORCHESTRATOR_SESSION_COOKIE) {
    headers.Cookie = process.env.ORCHESTRATOR_SESSION_COOKIE.trim();
  } else {
    headers["X-Owner-Id"] = process.env.ORCHESTRATOR_OWNER_ID || "henok";
  }
  return headers;
}

async function ensureOrchestratorWork(apiUrl, opts, probedChapters) {
  const headers = buildAuthHeaders();
  const wsRes = await fetch(`${apiUrl}/v1/cinema/studio`, { headers });
  if (!wsRes.ok) {
    throw new Error(
      `Could not reach ${apiUrl}/v1/cinema/studio (HTTP ${wsRes.status}). Start orchestrator or pass --local-only.`,
    );
  }
  const ws = await wsRes.json();
  const existing = (ws.works ?? []).find((w) => w.slug === opts.slug);
  if (existing) {
    const maxRel = Math.max(
      0,
      ...(existing.releases ?? []).map((r) => r.releaseNumber ?? 0),
    );
    return { work: existing, nextVersion: opts.version ?? maxRel + 1 };
  }

  const tpl = CINEMA_FILMS.find((f) => f.slug === opts.slug);
  const title =
    opts.title ||
    tpl?.title ||
    opts.slug
      .split("-")
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(" ");

  const createPayload = {
    slug: opts.slug,
    surface: opts.surface || tpl?.surface || "dot",
    kind: opts.kind || tpl?.kind || "Visual essay",
    eyebrow: tpl?.eyebrow || "Digital Organism Theory",
    title,
    shortTitle: tpl?.shortTitle || title,
    lead: opts.lead || tpl?.lead || "",
    description: opts.description || tpl?.description || "",
    contentNote: tpl?.contentNote ?? null,
    companionLabel: tpl?.companionLink?.label ?? null,
    companionTo: tpl?.companionLink?.to ?? null,
    aiDisclosure:
      tpl?.aiDisclosure ||
      "Written and directed by Henok Ghebrechristos · Visuals and sound built with AI generation and procedural tools under the author’s direction.",
    youtubeUrl: tpl?.youtubeUrl ?? "https://www.youtube.com/@dotheory",
    chapters: tpl?.chapters?.length ? tpl.chapters : probedChapters,
    sources: tpl?.sources ?? [],
    nextActions: tpl?.nextActions ?? [
      { label: "Read Book One", to: "/book/digital-organism-theory", primary: true },
    ],
  };

  const createRes = await fetch(`${apiUrl}/v1/cinema/works`, {
    method: "POST",
    headers: { ...headers, "Content-Type": "application/json" },
    body: JSON.stringify(createPayload),
  });
  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Failed creating film work (${createRes.status}): ${errText}`);
  }
  const created = await createRes.json();
  return { work: created, nextVersion: opts.version ?? 1 };
}

function mirrorIntoLocalObjectStore(outDir, slug, version) {
  const localRoot =
    process.env.ORCHESTRATOR_LOCAL_OBJECT_STORE_ROOT ||
    path.join(REPO_ROOT, "backend", "orchestrator", ".data", "orchestrator-objects");
  const bucket =
    process.env.ORCHESTRATOR_OBJECT_STORE_BUCKET || "dot-orchestrator-local";
  const dest = path.join(localRoot, bucket, "films", slug, `v${version}`);
  mkdirSync(path.dirname(dest), { recursive: true });
  cpSync(outDir, dest, { recursive: true, force: true });
  return dest;
}

function syncSingleReleaseToCloud(outDir, slug, version) {
  const rcloneRemote = (process.env.CINEMA_R2_REMOTE || "").trim();
  if (!rcloneRemote) return false;
  const target = `${rcloneRemote.replace(/\/+$/, "")}/films/${slug}/v${version}`;
  console.log(`[upload] Syncing ONLY films/${slug}/v${version} -> ${target}`);
  const res = spawnSync(
    "rclone",
    [
      "copy",
      outDir,
      target,
      "--header-upload",
      "Cache-Control: public, max-age=31536000, immutable",
    ],
    { stdio: "inherit" },
  );
  if (res.status !== 0) {
    throw new Error(`rclone copy failed (exit ${res.status})`);
  }
  return true;
}

async function main() {
  const opts = parsePublishArgs(process.argv.slice(2));
  const resolvedVideo = path.resolve(opts.videoPath);
  if (!existsSync(resolvedVideo)) {
    throw new Error(`Video file not found: ${resolvedVideo}`);
  }

  const ffmpeg = resolveBinary("ffmpeg");
  const ffprobe = resolveBinary("ffprobe");
  const probed = probeVideoFile(ffprobe, resolvedVideo);

  const apiUrl = (
    process.env.ORCHESTRATOR_URL ||
    process.env.VITE_ORCHESTRATOR_URL ||
    "http://127.0.0.1:8000"
  ).replace(/\/+$/, "");

  let workInfo = null;
  let version = opts.version ?? nextLocalVersion(opts.slug);
  if (!opts.localOnly) {
    workInfo = await ensureOrchestratorWork(apiUrl, opts, probed.chapters);
    version = workInfo.nextVersion;
  }

  const outDir = path.join(PACKAGED_ROOT, opts.slug, `v${version}`);
  const pubDir = path.join(PUBLIC_CINEMA, opts.slug);
  mkdirSync(outDir, { recursive: true });
  mkdirSync(pubDir, { recursive: true });

  console.log(
    `[probe]  ${opts.slug} v${version}: ${probed.width}x${probed.height} · ${probed.durationSeconds}s`,
  );

  // 1. Poster frame
  const posterOut = path.join(outDir, "poster.webp");
  if (opts.posterPath) {
    const srcPoster = path.resolve(opts.posterPath);
    if (!existsSync(srcPoster)) throw new Error(`Poster not found: ${srcPoster}`);
    runFfmpeg(
      ffmpeg,
      ["-i", srcPoster, "-vf", "scale='min(1920,iw)':-2:flags=lanczos", "-q:v", "82", posterOut],
      "poster",
    );
  } else {
    const grabAt =
      Number.isFinite(opts.posterSecond) && opts.posterSecond >= 0
        ? opts.posterSecond
        : Math.min(4.0, Math.max(0, probed.durationSeconds * 0.12));
    runFfmpeg(
      ffmpeg,
      [
        "-ss",
        String(grabAt),
        "-i",
        resolvedVideo,
        "-frames:v",
        "1",
        "-vf",
        "scale='min(1920,iw)':-2:flags=lanczos",
        "-q:v",
        "82",
        posterOut,
      ],
      "frame poster",
    );
  }
  copyFileSync(posterOut, path.join(pubDir, "poster.webp"));

  // 2. Subtitles (.srt or .vtt -> captions.en.vtt)
  let hasCaptions = false;
  if (opts.captionsPath) {
    const srcCap = path.resolve(opts.captionsPath);
    if (!existsSync(srcCap)) throw new Error(`Captions not found: ${srcCap}`);
    const rawCap = readFileSync(srcCap, "utf8");
    const vtt = rawCap.trimStart().startsWith("WEBVTT")
      ? `${rawCap.trim()}\n`
      : srtToWebVtt(rawCap);
    writeFileSync(path.join(outDir, "captions.en.vtt"), vtt, "utf8");
    writeFileSync(path.join(pubDir, "captions.en.vtt"), vtt, "utf8");
    hasCaptions = true;
  }

  // 3. Chapters WebVTT
  const effectiveChapters =
    workInfo?.work?.chapters?.length > 0 ? workInfo.work.chapters : probed.chapters;
  let hasChaptersVtt = false;
  if (effectiveChapters.length > 0) {
    const chVtt = chaptersToWebVtt(
      effectiveChapters.map((c) => ({
        start: c.start,
        end: c.end,
        title: `${c.number ? `${c.number} · ` : ""}${c.title}`,
      })),
    );
    writeFileSync(path.join(outDir, "chapters.vtt"), chVtt, "utf8");
    writeFileSync(path.join(pubDir, "chapters.vtt"), chVtt, "utf8");
    hasChaptersVtt = true;
  }

  // 4. Normalized -16 LUFS fast-start MP4 rungs + keyframe-aligned fMP4 HLS
  const mp41080 = path.join(outDir, "stream-1080p.mp4");
  const mp4720 = path.join(outDir, "stream-720p.mp4");
  const audioFilter = "loudnorm=I=-16:TP=-1.5:LRA=14";

  console.log(`[encode] ${opts.slug} v${version} -> stream-1080p.mp4 (-16 LUFS)`);
  runFfmpeg(
    ffmpeg,
    [
      "-i",
      resolvedVideo,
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
    "1080p MP4",
  );

  console.log(`[encode] ${opts.slug} v${version} -> stream-720p.mp4`);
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
      "-c:a",
      "copy",
      "-movflags",
      "+faststart",
      mp4720,
    ],
    "720p MP4",
  );

  console.log(`[hls]    ${opts.slug} v${version} -> adaptive fMP4 HLS`);
  mkdirSync(path.join(outDir, "1080p"), { recursive: true });
  mkdirSync(path.join(outDir, "720p"), { recursive: true });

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
    "1080p HLS",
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
    "720p HLS",
  );

  const w1080 = Math.min(1920, probed.width);
  const h1080 = Math.round((w1080 * probed.height) / probed.width / 2) * 2;
  const w720 = Math.min(1280, probed.width);
  const h720 = Math.round((w720 * probed.height) / probed.width / 2) * 2;

  writeFileSync(
    path.join(outDir, "master.m3u8"),
    [
      "#EXTM3U",
      "#EXT-X-VERSION:7",
      "#EXT-X-INDEPENDENT-SEGMENTS",
      `#EXT-X-STREAM-INF:BANDWIDTH=5400000,AVERAGE-BANDWIDTH=3800000,RESOLUTION=${w1080}x${h1080},CODECS="avc1.640028,mp4a.40.2"`,
      "1080p/playlist.m3u8",
      `#EXT-X-STREAM-INF:BANDWIDTH=2600000,AVERAGE-BANDWIDTH=1800000,RESOLUTION=${w720}x${h720},CODECS="avc1.64001f,mp4a.40.2"`,
      "720p/playlist.m3u8",
      "",
    ].join("\n"),
    "utf8",
  );

  const manifest = {
    schema: "dot.cinema.release.v1",
    slug: opts.slug,
    version,
    durationSeconds: probed.durationSeconds,
    width: w1080,
    height: h1080,
    poster: "poster.webp",
    hls: "master.m3u8",
    streams: { "1080p": "stream-1080p.mp4", "720p": "stream-720p.mp4" },
    captions: hasCaptions ? "captions.en.vtt" : null,
    chaptersVtt: hasChaptersVtt ? "chapters.vtt" : null,
    chapters: effectiveChapters,
    packagedAt: new Date().toISOString(),
  };
  writeFileSync(
    path.join(outDir, "manifest.json"),
    `${JSON.stringify(manifest, null, 2)}\n`,
    "utf8",
  );

  // 5. Stage to local object store & optional targeted R2 upload
  const localObjectDest = mirrorIntoLocalObjectStore(outDir, opts.slug, version);
  console.log(`[store]  Staged local object-store bundle -> ${localObjectDest}`);
  syncSingleReleaseToCloud(outDir, opts.slug, version);

  // 6. Register & publish in FastAPI Orchestrator
  if (!opts.localOnly && workInfo) {
    const regRes = await fetch(
      `${apiUrl}/v1/cinema/works/${encodeURIComponent(workInfo.work.id)}/releases`,
      {
        method: "POST",
        headers: { ...buildAuthHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({
          releaseNumber: version,
          durationSeconds: probed.durationSeconds,
          width: w1080,
          height: h1080,
          hasHls: true,
          hasCaptions,
          hasChaptersVtt,
          posterFilename: "poster.webp",
          publish: opts.publish,
          placementSlot: opts.publish ? opts.place : null,
          chapters: probed.chapters.length > 0 ? probed.chapters : null,
        }),
      },
    );
    if (!regRes.ok) {
      const errBody = await regRes.text();
      throw new Error(`Failed registering release (${regRes.status}): ${errBody}`);
    }
    console.log(
      `[live]   ${opts.slug} v${version} ${opts.publish ? "PUBLISHED" : "saved as draft"}${opts.place ? ` (placed on ${opts.place})` : ""} -> /films/${opts.slug}`,
    );
  } else {
    console.log(`[ready]  Packaged ${opts.slug} v${version} locally (--local-only).`);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch((err) => {
    console.error(`[cinema:publish] ${err instanceof Error ? err.message : String(err)}`);
    process.exit(1);
  });
}
