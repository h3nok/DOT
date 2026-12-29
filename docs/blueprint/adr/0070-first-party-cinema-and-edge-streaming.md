# ADR-0070: First-Party Cinema Primitive, Studio Publishing, and Placement Slots

- **Status:** Accepted
- **Date:** 2026-12-28 (updated 2026-12-29)
- **Deciders:** Founder ("What I want to do is be able to upload videos and publish them, and then a cleaner player. And then how are we going to synchronize and how do we know placement? ... a clear sort of pipeline for me to produce my videos and then also publish them from this development box.")
- **Relates to:** ADR-0004 (Attention OS primitives), ADR-0030 (Living Academy, fixed publications), ADR-0033 (Static route materialization), ADR-0055 (Calm hero without concept slideshow), ADR-0072 (One action primitive)

## Context

DOT and The American Millennial Manifesto produce rendered short trailers (`DOT-trailer`, `AMM-trailer`) and long-form visual essays (*The Missing Witness*, *Who Are You Becoming?*). Three constraints govern how those films reach viewers:

1. Embedding third-party YouTube `<iframe>` players on `dotheory.org` would violate Law L9 (third-party tracking cookies and behavioral profiling) and Laws L2/L3 (algorithmic "Up Next" walls that erase natural stopping cues).
2. Synchronizing against a local `media/films/` drafts directory is error-prone because working directories hold multiple intermediate cuts (`v15`, `v17`, `v18`) that must never be exposed accidentally, nor does a folder scan express *where* on the platform a film belongs.
3. The player itself must protect attention rather than mimic noisy streaming widgets: no corner watermarks, quality badges, or multi-row button toolbars cluttering the artwork.

## Decision

1. **Quiet, minimal Attention-OS Cinema Player (`frontend/src/attention-os/cinema/`).**
   - **Pre-screening state:** Pure poster artwork with a single subtle `1px` hairline and one compact `Play · duration` pill in the bottom-left corner (`0 KB` video downloaded before click).
   - **Active playback:** A 5-control auto-hiding floating bar (`Play/Pause`, `Timecode`, clickable `Chapter` trigger when chapters exist, `Subtitles`, `Volume`, `Fullscreen`) above a `2px` hairline chapter-segmented scrubber that disappears completely (with the cursor) after `2s` of stillness.
   - **Natural completion:** Quiet completion card with deliberate reading paths and `Replay from 0:00` — never `autoplayNext` or recommendation grids.

2. **Explicit Studio Upload, Immutable Releases & Surface Placement Slots (`/v1/cinema` + `/studio/films`).**
   - FastAPI Orchestrator persists three tables (`0026_cinema_works_and_releases`):
     - `cinema_works` — canonical slug (`/films/:slug`), surface (`dot`, `amm`, `both`), format, synopsis, chapters, cited sources, AI disclosure, and lifecycle (`draft`, `released`, `withdrawn`).
     - `cinema_releases` — immutable versioned media bundles (`films/<slug>/v<N>/`) storing dimensions, duration, poster, WebVTT tracks, and HLS/MP4 availability.
     - `cinema_placements` — four explicit steward-controlled placement slots:
       - `dot_home` (`/` main DOT hero trailer trigger)
       - `amm_home` (`/amm` Manifesto hero trailer trigger)
       - `book_one` (`/book/digital-organism-theory` frontispiece trailer trigger)
       - `academy_lead` (`/academy/films` lead featured film)
   - **Web Studio Desk (`/studio/films`):** Lets the steward create or edit film works, stream-upload `.mp4` masters (+ `.srt`/`.vtt` subtitles and poster frames) with native `<progress>`, preview draft versions privately before release, publish or withdraw versions immediately (clearing placements on withdrawal), and assign the four surface placement slots.
   - **Media Delivery:** When `ORCHESTRATOR_CINEMA_CDN_URL` (e.g. `https://media.dotheory.org` backed by Cloudflare R2) is configured, public releases stream directly from the edge CDN; when unset (local dev or self-hosted object storage), `/v1/cinema/delivery/{slug}/v{N}/{asset}` serves published assets directly with strict filename allowlisting and HTTP `206 Partial Content` byte-range streaming.

3. **Single-Film Dev-Box Publish Pipeline (`pnpm --dir frontend cinema:publish`).**
   - Never scans or syncs `media/films/`. Instead, `scripts/publish-film.mjs` accepts **one explicit finished video master** (`pnpm --dir frontend cinema:publish /path/to/master.mp4 --slug <slug> --captions <subs.srt> --place <slot>`):
     1. Auto-probes resolution, duration, and embedded `ffmetadata` chapters via `ffprobe`.
     2. Packages `-16 LUFS` fast-start `1080p`/`720p` MP4s, keyframe-aligned fMP4 HLS (`master.m3u8`), `<120 KB` `poster.webp`, and `captions.en.vtt` into `films/<slug>/v<next>/`.
     3. Stages to local object storage and, when `CINEMA_R2_REMOTE` is set, uploads **only** `films/<slug>/v<next>/` with immutable cache headers.
     4. Registers and publishes the release + placement slot via `POST /v1/cinema/works/{id}/releases`, triggering static route materialization (`scripts/materialize-public-routes.mjs` -> `/films/<slug>/index.html`, `VideoObject` JSON-LD, sitemap, and `llms.txt`).

## Laws

- **Serves L1 (Predictable & calm) and L10 (Single focus):** Nothing autoplays with sound; unassigned placement slots render nothing; pre-play posters carry zero widget clutter.
- **Serves L2 (Natural completion) and L3 (No feed):** Films end on a finite completion card with reading links and Replay.
- **Serves L5 (No counters) and L9 (No surveillance):** Zero public view/like counters, zero third-party embeds, cookies, or trackers.
- **Serves L7 (Reversible & accessible):** One-click withdrawal in `/studio/films` removes a film from `/v1/cinema/public`, all placement slots, and `/v1/cinema/delivery/...`; native `<dialog closedby="any">` dismissal, keyboard transport, WebVTT subtitles, and static HTML transcripts preserve accessibility.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Sync against `media/films/` folder | No database needed | Risks publishing unfinished drafts; no version control or placement awareness | Rejected |
| Embed YouTube / Vimeo `<iframe>` players | Zero hosting setup | Violates L9 (third-party tracking) and L2/L3 (related-video feeds) | Rejected |
| First-party quiet `<CinemaPlayer />` + `/studio/films` upload & placement slots + single-film `cinema:publish` CLI | Clean UI, explicit versioned releases & placement slots, works from browser or workstation | Requires `ffmpeg` for multi-bitrate HLS packaging | **Chosen** |
