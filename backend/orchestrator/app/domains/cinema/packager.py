"""Media probing, caption normalization, and streaming packaging for uploaded films."""

from __future__ import annotations

import dataclasses
import json
import os
import pathlib
import re
import shutil
import subprocess
import tempfile

_SRT_TIMESTAMP_RE = re.compile(r"(\d{2}:\d{2}:\d{2}),(\d{3})\s*-->\s*(\d{2}:\d{2}:\d{2}),(\d{3})")

_FALLBACK_POSTER_SVG = (
    '<svg xmlns="http://www.w3.org/2000/svg" width="1920" height="1080" '
    'viewBox="0 0 1920 1080">\n'
    '  <rect width="1920" height="1080" fill="#0d0d0c"/>\n'
    '  <circle cx="960" cy="540" r="6" fill="#f3efe6" opacity="0.85"/>\n'
    "</svg>\n"
)


@dataclasses.dataclass(frozen=True)
class PackagedAssetBundle:
    duration_seconds: float
    width: int
    height: int
    has_hls: bool
    has_captions: bool
    has_chapters_vtt: bool
    poster_filename: str
    probed_chapters: list[dict[str, object]]
    files: dict[str, bytes]


def _resolve_binary(name: str) -> str | None:
    env_key = "FFMPEG_BIN" if name == "ffmpeg" else "FFPROBE_BIN"
    configured = os.environ.get(env_key, "").strip()
    if configured and pathlib.Path(configured).is_file():
        return configured
    found = shutil.which(name)
    if found:
        return found
    cache_candidate = pathlib.Path.home() / ".cache" / "ffmpeg-bin" / name
    if cache_candidate.is_file():
        return str(cache_candidate)
    return None


def normalize_captions_to_vtt(raw_text: str) -> str:
    """Convert SubRip (.srt) or WebVTT text into clean UTF-8 WebVTT."""
    cleaned = raw_text.lstrip("\ufeff").replace("\r\n", "\n").replace("\r", "\n").strip()
    if not cleaned:
        return ""
    if cleaned.startswith("WEBVTT"):
        return cleaned + "\n"

    blocks = re.split(r"\n{2,}", cleaned)
    cues: list[str] = ["WEBVTT", ""]
    for block in blocks:
        lines = [ln.strip() for ln in block.split("\n") if ln.strip()]
        if not lines:
            continue
        if lines[0].isdigit() and len(lines) > 1:
            lines = lines[1:]
        if not lines:
            continue
        header = _SRT_TIMESTAMP_RE.sub(r"\1.\2 --> \3.\4", lines[0])
        if "-->" not in header:
            continue
        cues.append(header)
        cues.extend(lines[1:])
        cues.append("")
    return "\n".join(cues).rstrip() + "\n"


def format_vtt_timestamp(seconds: float) -> str:
    whole_ms = max(0, round(seconds * 1000))
    hrs = whole_ms // 3_600_000
    rem = whole_ms % 3_600_000
    mins = rem // 60_000
    rem %= 60_000
    secs = rem // 1000
    ms = rem % 1000
    return f"{hrs:02d}:{mins:02d}:{secs:02d}.{ms:03d}"


def build_chapters_vtt(chapters: list[dict[str, object]]) -> str:
    if not chapters:
        return ""
    lines = ["WEBVTT", ""]
    for ch in chapters:
        start = float(ch.get("start", 0.0))
        end = float(ch.get("end", start))
        num = str(ch.get("number", "")).strip()
        title = str(ch.get("title", "")).strip()
        label = f"{num} · {title}".strip(" ·")
        lines.append(f"{format_vtt_timestamp(start)} --> {format_vtt_timestamp(end)}")
        lines.append(label or "Chapter")
        lines.append("")
    return "\n".join(lines).rstrip() + "\n"


def _probe_media(
    ffprobe_bin: str, video_path: pathlib.Path
) -> tuple[float, int, int, list[dict[str, object]]] | None:
    try:
        proc = subprocess.run(
            [
                ffprobe_bin,
                "-v",
                "quiet",
                "-print_format",
                "json",
                "-show_format",
                "-show_streams",
                "-show_chapters",
                str(video_path),
            ],
            capture_output=True,
            text=True,
            timeout=30,
            check=False,
        )
        if proc.returncode != 0 or not proc.stdout:
            return None
        info = json.loads(proc.stdout)
    except (OSError, subprocess.SubprocessError, ValueError):
        return None

    streams = info.get("streams") or []
    video_stream = next((s for s in streams if s.get("codec_type") == "video"), None)
    if not video_stream:
        return None

    width = int(video_stream.get("width") or 1920)
    height = int(video_stream.get("height") or 1080)
    raw_dur = (info.get("format") or {}).get("duration") or video_stream.get("duration")
    try:
        duration = max(1.0, round(float(raw_dur), 2))
    except (TypeError, ValueError):
        duration = 60.0

    probed_chapters: list[dict[str, object]] = []
    for idx, ch in enumerate(info.get("chapters") or []):
        try:
            start = round(float(ch.get("start_time", 0.0)), 2)
            end = round(float(ch.get("end_time", duration)), 2)
        except (TypeError, ValueError):
            continue
        title = str((ch.get("tags") or {}).get("title") or f"Part {idx + 1}").strip()
        probed_chapters.append(
            {
                "id": f"ch-{idx:02d}",
                "number": f"{idx:02d}",
                "title": title,
                "start": start,
                "end": max(start, end),
            }
        )
    return duration, width, height, probed_chapters


def package_uploaded_film(
    *,
    video_bytes: bytes,
    poster_bytes: bytes | None,
    poster_ext: str | None,
    captions_text: str | None,
    existing_chapters: list[dict[str, object]],
) -> PackagedAssetBundle:
    """Package an uploaded `.mp4` (+ optional poster and captions) into a release bundle."""
    ffmpeg_bin = _resolve_binary("ffmpeg")
    ffprobe_bin = _resolve_binary("ffprobe")

    duration = 60.0
    width = 1920
    height = 1080
    probed_chapters: list[dict[str, object]] = []
    files: dict[str, bytes] = {}
    poster_filename = "poster.svg"

    with tempfile.TemporaryDirectory(prefix="dot-cinema-") as tmp:
        tmp_dir = pathlib.Path(tmp)
        in_video = tmp_dir / "source.mp4"
        in_video.write_bytes(video_bytes)

        probed = _probe_media(ffprobe_bin, in_video) if ffprobe_bin else None
        if probed is not None:
            duration, width, height, probed_chapters = probed

        # Fast-start MP4 remux when ffmpeg is available and container is valid.
        fast_mp4 = tmp_dir / "stream-1080p.mp4"
        remuxed = False
        if ffmpeg_bin and probed is not None:
            try:
                proc = subprocess.run(
                    [
                        ffmpeg_bin,
                        "-y",
                        "-v",
                        "error",
                        "-i",
                        str(in_video),
                        "-c",
                        "copy",
                        "-movflags",
                        "+faststart",
                        str(fast_mp4),
                    ],
                    capture_output=True,
                    timeout=120,
                    check=False,
                )
                remuxed = proc.returncode == 0 and fast_mp4.is_file()
            except (OSError, subprocess.SubprocessError):
                remuxed = False

        mp4_payload = fast_mp4.read_bytes() if remuxed else video_bytes
        files["stream-1080p.mp4"] = mp4_payload
        files["stream-720p.mp4"] = mp4_payload

        # Poster image: supplied poster first, ffmpeg frame grab second, SVG fallback third.
        if poster_bytes:
            clean_ext = (poster_ext or ".webp").lower()
            if clean_ext == ".jpeg":
                clean_ext = ".jpg"
            if clean_ext not in {".webp", ".jpg", ".png", ".svg"}:
                clean_ext = ".webp"
            poster_filename = f"poster{clean_ext}"
            files[poster_filename] = poster_bytes
        elif ffmpeg_bin and probed is not None:
            grab_time = min(2.5, max(0.0, duration * 0.12))
            grab_out = tmp_dir / "poster.webp"
            try:
                proc = subprocess.run(
                    [
                        ffmpeg_bin,
                        "-y",
                        "-v",
                        "error",
                        "-ss",
                        f"{grab_time:.2f}",
                        "-i",
                        str(in_video),
                        "-frames:v",
                        "1",
                        "-q:v",
                        "82",
                        str(grab_out),
                    ],
                    capture_output=True,
                    timeout=30,
                    check=False,
                )
                if proc.returncode == 0 and grab_out.is_file():
                    poster_filename = "poster.webp"
                    files[poster_filename] = grab_out.read_bytes()
            except (OSError, subprocess.SubprocessError):
                pass

        if poster_filename not in files:
            poster_filename = "poster.svg"
            files[poster_filename] = _FALLBACK_POSTER_SVG.encode("utf-8")

    has_captions = False
    if captions_text:
        vtt = normalize_captions_to_vtt(captions_text)
        if vtt:
            files["captions.en.vtt"] = vtt.encode("utf-8")
            has_captions = True

    effective_chapters = existing_chapters or probed_chapters
    has_chapters_vtt = False
    if effective_chapters:
        chapters_vtt = build_chapters_vtt(effective_chapters)
        if chapters_vtt:
            files["chapters.vtt"] = chapters_vtt.encode("utf-8")
            has_chapters_vtt = True

    return PackagedAssetBundle(
        duration_seconds=duration,
        width=width,
        height=height,
        has_hls=False,
        has_captions=has_captions,
        has_chapters_vtt=has_chapters_vtt,
        poster_filename=poster_filename,
        probed_chapters=probed_chapters,
        files=files,
    )
