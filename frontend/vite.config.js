import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath, URL } from "node:url";
import { visualizer } from "rollup-plugin-visualizer";
import { defineConfig } from "vite";
import { essaysPlugin } from "./scripts/essays.mjs";
import { contactPreviewPlugin } from "./scripts/contact-preview.mjs";
import { localOrchestratorPlugin } from "./scripts/local-orchestrator.mjs";
import { bookV5PreviewPlugin } from "./scripts/book-v5-preview.mjs";
import { cinemaPreviewPlugin } from "./scripts/cinema-dev.mjs";

// https://vite.dev/config/
export default defineConfig({
  base: "/", // GitHub Pages base path (updated for public readiness)
  // Keep generated optimizer state outside node_modules. Local containers have
  // historically mounted that directory under a different uid, which leaves
  // Vite unable to refresh stale lazy-module dependencies.
  cacheDir: process.env.DOT_VITE_CACHE_DIR || ".vite-cache",
  plugins: [
    // The optimizer lives outside node_modules, so explicitly keep its
    // generated dependencies out of Babel and React Fast Refresh.
    react({ exclude: /[/\\]\.vite-cache[/\\]/ }),
    tailwindcss(),
    // Publishes src/content/essays as /essays/index.json + /essays/<slug>.md
    // and refuses to build if an essay's front matter is incomplete (ADR-0033).
    essaysPlugin(),
    localOrchestratorPlugin(),
    contactPreviewPlugin(),
    bookV5PreviewPlugin(),
    cinemaPreviewPlugin(),
    // A bundle map is useful locally and is also a 1 MB implementation map we
    // have no reason to publish beside the book. Generate it only for the
    // explicit analysis command, never for a normal release.
    ...(process.env.ANALYZE === "1"
      ? [
          visualizer({
            filename: "dist/stats.html",
            open: false,
            gzipSize: true,
            brotliSize: true,
          }),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;

          // Full-text HTML export is private author tooling. Keep its static
          // renderer out of the public site's eagerly loaded React runtime.
          if (id.includes("/node_modules/react-dom/") && (id.includes("/server") || id.includes("react-dom-server"))) {
            return "writing-export-runtime";
          }

          // Keep the entry's actual runtime together. The old entry-based
          // vendor chunk captured only React's wrapper modules (and therefore
          // emitted empty) while react-dom/client stayed in the application
          // chunk.
          if (
            id.includes("/node_modules/react/") ||
            id.includes("/node_modules/react-dom/") ||
            id.includes("/node_modules/scheduler/")
          ) {
            return "framework";
          }

          if (
            id.includes("/node_modules/react-router/") ||
            id.includes("/node_modules/react-router-dom/")
          ) {
            return "router";
          }

          // Motion is shared by several lazy public surfaces. Keeping it out
          // of the entry prevents a visitor who opens a quiet route from
          // paying for every animation feature before that route is known.
          if (
            id.includes("/node_modules/framer-motion/") ||
            id.includes("/node_modules/motion-dom/") ||
            id.includes("/node_modules/motion-utils/")
          ) {
            return "motion";
          }

          // These substantial capabilities belong to the routes that use
          // them. In particular, Radix used to capture React's JSX runtime and
          // become an unconditional modulepreload on the public homepage.
          if (
            id.includes("/node_modules/@radix-ui/") ||
            id.includes("/node_modules/@floating-ui/") ||
            id.includes("/node_modules/react-remove-scroll/") ||
            id.includes("/node_modules/react-remove-scroll-bar/") ||
            id.includes("/node_modules/react-style-singleton/") ||
            id.includes("/node_modules/use-callback-ref/") ||
            id.includes("/node_modules/use-sidecar/")
          ) {
            return "radix";
          }

          return undefined;
        },
      },
    },
  },
  // PWA Configuration
  server: {
    headers: {
      "Service-Worker-Allowed": "/",
    },
    // Local API calls share this origin so development session cookies work.
    // The separate contact-preview plugin opts only public intake into a live API.
  },
  // Ensure manifest.json and service worker are copied
  publicDir: "public",
});
