// When each word of the film's narration is said, for its subtitles. The word timestamps come from
// transcribe-voiceover.py (<run>/words.json); the words shown always come from the approved script.
import { readFile } from "node:fs/promises";
import path from "node:path";

import { alignedWords } from "./voiceover-captions.mjs";

/** Each take starts this long after its line begins (render-dark-film.mjs places it there). */
export const VOICE_DELAY_SECONDS = 0.1;

/**
 * Absolute word timings for each narrated line, keyed by what it says: one { start, end } for
 * every whitespace-separated word of `speech`. A take whose recognition strays too far from the
 * script is left out, and its subtitles fall back to estimated timing.
 */
export function narrationWordTimings(lines, takes, { delaySeconds = VOICE_DELAY_SECONDS, warn = console.warn } = {}) {
  const timings = {};
  for (const line of lines) {
    const take = takes.find((item) => item.text === line.text);
    if (!take) continue;
    try {
      const { words } = alignedWords(line.speech, { number: line.text, segments: [{ words: take.words.map(({ word, start, end }) => ({ word, start, end })) }] });
      timings[line.speech] = words.map(({ start, end }) => ({
        start: Math.round((line.start + delaySeconds + start) * 1000) / 1000,
        end: Math.round((line.start + delaySeconds + end) * 1000) / 1000,
      }));
    } catch (error) {
      warn(`Subtitles use estimated timing for "${line.text.slice(0, 60)}": ${error.message}`);
    }
  }
  return timings;
}

/** The word timings for a narration run, or null when it has not been transcribed. */
export async function loadNarrationWordTimings(runDirectory, lines, options) {
  let parsed;
  try {
    parsed = JSON.parse(await readFile(path.join(runDirectory, "words.json"), "utf8"));
  } catch (error) {
    if (error.code === "ENOENT") return null;
    throw error;
  }
  return narrationWordTimings(lines, parsed.takes, options);
}
