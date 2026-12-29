import { createReadStream, existsSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PACKAGED_ROOT = path.resolve(HERE, "..", "..", "media", "packaged", "films");
const PREFIX = "/__cinema/films/";

const MIME_BY_EXT = {
  ".m3u8": "application/vnd.apple.mpegurl; charset=utf-8",
  ".m4s": "video/iso.segment",
  ".mp4": "video/mp4",
  ".vtt": "text/vtt; charset=utf-8",
  ".webp": "image/webp",
  ".jpg": "image/jpeg",
  ".json": "application/json; charset=utf-8",
};

function attachCinemaMiddleware(middlewares) {
  middlewares.use((req, res, next) => {
    const rawUrl = req.url ? req.url.split("?")[0] : "";
    if (!rawUrl.startsWith(PREFIX)) return next();
    if (req.method !== "GET" && req.method !== "HEAD") {
      res.statusCode = 405;
      res.end("Method Not Allowed");
      return;
    }

    const rel = decodeURIComponent(rawUrl.slice(PREFIX.length));
    const resolved = path.resolve(PACKAGED_ROOT, rel);
    if (!resolved.startsWith(`${PACKAGED_ROOT}${path.sep}`) || !existsSync(resolved)) {
      res.statusCode = 404;
      res.end("Not Found");
      return;
    }

    const stat = statSync(resolved);
    if (!stat.isFile()) {
      res.statusCode = 404;
      res.end("Not Found");
      return;
    }

    const ext = path.extname(resolved).toLowerCase();
    const contentType = MIME_BY_EXT[ext] || "application/octet-stream";
    res.setHeader("Content-Type", contentType);
    res.setHeader("Accept-Ranges", "bytes");
    res.setHeader("Cache-Control", "no-cache");

    const range = req.headers.range;
    if (range && range.startsWith("bytes=")) {
      const [startStr, endStr] = range.slice(6).split("-");
      const start = startStr ? Number.parseInt(startStr, 10) : 0;
      const end = endStr ? Number.parseInt(endStr, 10) : stat.size - 1;
      if (
        Number.isNaN(start) ||
        Number.isNaN(end) ||
        start < 0 ||
        end >= stat.size ||
        start > end
      ) {
        res.statusCode = 416;
        res.setHeader("Content-Range", `bytes */${stat.size}`);
        res.end();
        return;
      }

      res.statusCode = 206;
      res.setHeader("Content-Range", `bytes ${start}-${end}/${stat.size}`);
      res.setHeader("Content-Length", String(end - start + 1));
      if (req.method === "HEAD") {
        res.end();
        return;
      }
      createReadStream(resolved, { start, end }).pipe(res);
      return;
    }

    res.statusCode = 200;
    res.setHeader("Content-Length", String(stat.size));
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    createReadStream(resolved).pipe(res);
  });
}

/**
 * Serves packaged HLS and byte-range MP4 bundles from `../media/packaged/films/`
 * at `/__cinema/films/` during local `vite dev` and `vite preview` (ADR-0070).
 */
export function cinemaPreviewPlugin() {
  return {
    name: "dot-cinema-preview",
    configureServer(server) {
      attachCinemaMiddleware(server.middlewares);
    },
    configurePreviewServer(server) {
      attachCinemaMiddleware(server.middlewares);
    },
  };
}
