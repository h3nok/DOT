# ADR-0070: First-Party Cinema Primitive and Edge Streaming

- **Status:** Accepted
- **Date:** 2026-12-28
- **Deciders:** Founder ("I would like to add a trailer to each section... we also need a video player, and this is going to be its own platform.")
- **Relates to:** ADR-0004 (Attention OS primitives), ADR-0030 (Living Academy, fixed publications), ADR-0033 (Static route materialization), ADR-0055 (Calm hero without concept slideshow)

## Context

DOT and The American Millennial Manifesto now have rendered short trailers (`DOT-trailer`, `AMM-trailer`) and long-form visual essays (*The Missing Witness*, *Who Are You Becoming?*). Until now:

1. `blocks/films/DrawnFilmPlayer.tsx` animated code-drawn SVG/DOM frames via `requestAnimationFrame`; it could not play rendered video streams.
2. Embedding third-party YouTube `<iframe>` players on `dotheory.org` would violate Law L9 (third-party tracking cookies and behavioral profiling) and Laws L2/L3 (algorithmic "Up Next" walls that erase natural stopping cues).
3. Mezzanine film masters in `media/films/` are archival multi-hundred-megabyte to multi-gigabyte files (`2.74 GB` for *The Missing Witness*). They cannot be committed to Git or served from GitHub Pages (`100 MB` file limit), nor should video byte streams pass through FastAPI Cloud Run API containers.

## Decision

1. **Four-plane separation.**
   - **Media Delivery Plane (`media.dotheory.org`):** Each released cut is packaged into an immutable, versioned object-store prefix (`films/<slug>/v<version>/`) containing adaptive fMP4 HLS (`master.m3u8` across `1080p`, `720p`, and `480p` rungs normalized toward `-16 LUFS`), a fast-start `mp4` stream fallback, a `<120 KB` WebP poster, and WebVTT chapters and captions. In local development, Vite serves `media/packaged/` at `/__cinema/` so films play identically offline before upload to zero-egress object storage (Cloudflare R2 / CDN).
   - **Attention-OS Cinema Plane (`frontend/src/attention-os/cinema/`):** `<CinemaPlayer />` and `<TheaterModal />` provide a first-party HTML5 `<video>` screening room sharing the site's editorial transport vocabulary: chapter-notched timeline, chapter steppers, caption toggle, keyboard transport, fullscreen, and natural completion.
   - **Control & Knowledge Plane (`backend/orchestrator`):** Public releases start from versioned film manifests (`src/content/cinema/catalog.ts`) that map cleanly onto FastAPI `media_works` and `media_releases`, source-ledger citations, presigned R2 uploads, background `ffmpeg` workers, Twin transcript indexing, and signed-cookie edge access for future member or circle visibility.
   - **Static Materialization Plane (`scripts/materialize-public-routes.mjs`):** Each public film gets its own canonical screening address at `/films/:slug`, prerendered with `VideoObject` JSON-LD, OpenGraph poster metadata, chapter outline, primary source citations, and readable transcript copy.

2. **Threshold trailers preserve calm heroes and `< 2.0s` LCP.**
   - Major pillars (`/` for DOT, `/amm` for the Manifesto, `/book/digital-organism-theory` for Book One) expose a calm secondary *"Watch the trailer"* trigger that opens `<TheaterModal />` (built on native `<dialog closedby="any">`).
   - Idle pages mount zero `<video>` elements and download zero media bytes or HLS runtime chunks until the reader explicitly opens a trailer or clicks Play (`preload="none"`).
   - `/academy/films` remains a still catalogue that plays nothing itself (ADR-0030), linking each film to its dedicated screening room at `/films/:slug`. Bare `/films` continues redirecting to `/academy/films`.

## Laws

- **Serves L1 (Predictable & calm) and L10 (Single focus):** Nothing autoplays with sound; hero primary reading actions remain singular while trailers open deliberately in a focused theater or dedicated screening page.
- **Serves L2 (Natural completion) and L3 (No feed):** Films end on a quiet completion state with intentional reading paths and Replay—never `autoplayNext`, countdown timers, or recommendation grids.
- **Serves L5 (No counters) and L9 (No surveillance):** Zero public view/like counters, zero third-party embeds, cookies, or trackers. YouTube remains strictly an outward syndication link.
- **Serves L7 (Reversible & accessible):** Native `<dialog>` Esc/backdrop dismissal, keyboard controls, WebVTT captions, explicit content notes where needed, and readable transcripts without JavaScript.

## Consequences

- **Positive:** `dotheory.org` owns the entire viewing experience with instant adaptive playback, zero egress lock-in on R2/CDN, zero LCP degradation on `/` or `/amm`, and a direct path to Studio film management and multi-member media uploads.
- **Trade-off:** Rendered film assets live in `media/packaged/` locally (gitignored) and on object storage (`VITE_MEDIA_CDN_URL`) in production rather than inside the Git repository; if an external media origin is unreachable or unconfigured, `<CinemaPlayer />` degrades gracefully to the film's poster, chapters, transcript, and outward YouTube syndication link if one exists.

## Release

`media.dotheory.org` does not answer yet, so the films ship switched off. `CINEMA_RELEASED` in `src/content/cinema/catalog.ts` keeps every trailer trigger, the `/films/:slug` rooms, the catalogue section, and the prerendered pages, sitemap and `llms.txt` entries out of the site. To open them: upload `media/packaged/films/` to the media origin, add the posters and captions to `public/cinema/`, and set the switch to `true`.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Embed YouTube / Vimeo `<iframe>` players | Zero hosting setup | Violates L9 (third-party tracking) and L2/L3 (related-video feeds) | Rejected |
| Commit MP4s to `frontend/public/` on GitHub Pages | Simple relative paths | Exceeds GitHub Pages `100 MB` file limit; stalls mobile viewers | Rejected |
| Stream video bytes through FastAPI Cloud Run | Single backend origin | Expensive, stateful bandwidth bottleneck on API containers | Rejected |
| First-party `<CinemaPlayer />` + immutable HLS/MP4 bundles on Object Store CDN | Sovereign UX, `<400ms` start, `$0` R2 egress, zero idle page weight | Requires `ffmpeg` packaging step | **Chosen** |
