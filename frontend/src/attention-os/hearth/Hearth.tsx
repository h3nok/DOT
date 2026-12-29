import { useEffect, useRef, useState } from "react";
import { prefersStillness } from "../motion";
import { heatAt, lightFire } from "./fire";
import "./hearth.css";

/** Slower than this per frame, on average, and the fire is drawn coarser rather than allowed to stutter. */
const SLOW_FRAME = 1 / 38;
/** Still slower than this at its coarsest, and it goes out: the page matters more than its fire. */
const TOO_SLOW_FRAME = 1 / 20;
const COARSEST = .6;

/**
 * Attention OS · Hearth. A bed of fire along the foot of a screen. It catches once, when the reader's
 * scroll brings the screen into view, burns down within a few seconds, and stops: the canvas is taken
 * away and only still embers remain, so nothing moves while the reader reads (L1, L2).
 *
 * It is decoration, hidden from assistive technology and never in the way of a click. A reader who
 * asked for stillness, a page without JavaScript, and a browser without WebGL simply get the embers.
 * The space says whether it burns over paper or the dark (--hearth-paper), how tall, and how warm.
 */
export function Hearth({ seconds = 8, seed = 0 }: {
  /** How long the one burn lasts. */
  seconds?: number;
  /** Which fire this is. The same seed always burns the same way. */
  seed?: number;
}) {
  const bed = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<"embers" | "unlit" | "burning">("embers");

  // Hold the embers back until the reader arrives, then burn once.
  useEffect(() => {
    const node = bed.current;
    if (!node || typeof IntersectionObserver !== "function" || prefersStillness()) return;
    setState("unlit");
    const arrival = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      arrival.disconnect();
      setState(prefersStillness() ? "embers" : "burning");
    }, { threshold: .35 });
    arrival.observe(node);
    return () => arrival.disconnect();
  }, []);

  useEffect(() => {
    const strip = canvas.current;
    if (state !== "burning" || !strip) return;
    const fire = lightFire(strip, { seed, paper: getComputedStyle(strip).getPropertyValue("--hearth-paper").trim() !== "0" });
    if (!fire) { setState("embers"); return; }
    // The screen's own pixels, so the edges are sharp; fewer if this device cannot keep up.
    let sharpness = Math.min(2, window.devicePixelRatio || 1);
    const fit = () => {
      strip.width = Math.max(1, Math.round(strip.clientWidth * sharpness));
      strip.height = Math.max(1, Math.round(strip.clientHeight * sharpness));
    };
    fit();
    let frame = 0;
    let frames = 0;
    let since = 0;
    let elapsed = 0;
    let last = performance.now();
    const burn = (now: number) => {
      // A hidden tab pauses the burn rather than skipping it.
      const step = Math.min(.1, Math.max(0, (now - last) / 1000));
      elapsed += step;
      last = now;
      // Judge the device by a steady run of frames, never by the page's own first busy moments.
      if (elapsed > 1) { frames += 1; since += step; }
      if (frames === 20) {
        const pace = since / frames;
        if (pace > TOO_SLOW_FRAME && sharpness <= COARSEST) { setState("embers"); return; }
        if (pace > SLOW_FRAME && sharpness > COARSEST) { sharpness /= 1.5; fit(); }
        frames = since = 0;
      }
      if (elapsed >= seconds || prefersStillness()) { setState("embers"); return; }
      fire.draw(elapsed + seed * 10, heatAt(elapsed, seconds));
      frame = requestAnimationFrame(burn);
    };
    const out = () => setState("embers");
    strip.addEventListener("webglcontextlost", out);
    window.addEventListener("resize", fit);
    frame = requestAnimationFrame(burn);
    return () => {
      cancelAnimationFrame(frame);
      strip.removeEventListener("webglcontextlost", out);
      window.removeEventListener("resize", fit);
      fire.end();
    };
  }, [state, seconds, seed]);

  return (
    <div ref={bed} className="hearth" data-state={state} aria-hidden="true">
      {state === "burning" && <canvas ref={canvas} className="hearth-fire" />}
    </div>
  );
}
