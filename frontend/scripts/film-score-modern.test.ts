import { describe, expect, it } from "vitest";

import { renderModernScore, SCORE_STATES, scoreKeyframes } from "./film-score-modern.mjs";

const rate = 8000;
const shots = [
  { kind: "present", start: 0 },
  { kind: "normal", start: 6 },
  { kind: "erosion", start: 12 },
  { kind: "purpose", start: 18 },
];
const render = (voice: { at: number; samples: Float32Array }[] | null = null) =>
  renderModernScore({ rate, count: rate * 24, keyframes: scoreKeyframes({ shots, segments: [], openingSeconds: 24 }), voice });
const rms = (left: Float32Array, right: Float32Array, from: number, to: number) => {
  let sum = 0;
  for (let i = from * rate; i < to * rate; i++) sum += left[i] ** 2 + right[i] ** 2;
  return Math.sqrt(sum / (2 * (to - from) * rate));
};

describe("modern film score", () => {
  it("gives every opening shot a state, and orders keyframes in time", () => {
    for (const kind of ["mark", "present", "normal", "confused", "erosion", "health", "inherited", "unfulfilled", "lenses", "turn", "purpose", "design", "architecture", "pause", "title"]) {
      expect(SCORE_STATES[kind as keyof typeof SCORE_STATES], kind).toBeDefined();
    }
    const keys = scoreKeyframes({ shots, segments: [], openingSeconds: 24 });
    expect(keys.map((key) => key.at)).toEqual([0, 6, 12, 18]);
  });

  it("is deterministic, finite, stereo and leaves headroom", () => {
    const a = render();
    const b = render();
    expect(a.left.length).toBe(b.left.length);
    expect(a.right.length).toBe(b.right.length);
    let firstDiff = -1;
    let firstNonFinite = -1;
    let peak = 0;
    let side = 0;
    for (let i = 0; i < a.left.length; i++) {
      if (firstDiff === -1 && (!Object.is(a.left[i], b.left[i]) || !Object.is(a.right[i], b.right[i]))) {
        firstDiff = i;
      }
      if (firstNonFinite === -1 && (!Number.isFinite(a.left[i]) || !Number.isFinite(a.right[i]))) {
        firstNonFinite = i;
      }
      peak = Math.max(peak, Math.abs(a.left[i]), Math.abs(a.right[i]));
      side += Math.abs(a.left[i] - a.right[i]);
    }
    expect(firstDiff).toBe(-1);
    expect(firstNonFinite).toBe(-1);
    expect(peak).toBeLessThan(0.5);
    expect(side).toBeGreaterThan(0);
  });

  it("gives way beneath the voice", () => {
    const voice = [{ at: 12, samples: Float32Array.from({ length: rate * 5 }, (_, i) => 0.2 * Math.sin(i / 3)) }];
    const alone = render();
    const under = render(voice);
    expect(rms(under.left, under.right, 13, 16)).toBeLessThan(0.8 * rms(alone.left, alone.right, 13, 16));
  });
});
