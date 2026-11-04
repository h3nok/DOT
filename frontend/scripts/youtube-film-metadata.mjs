// Generates YouTube captions (SRT) and chapter lists for the dark trailer and the full film,
// from the same timings the film renders with. Writes into design/youtube/assets/.
// Usage: pnpm dlx vite-node scripts/youtube-film-metadata.mjs <version> [--voiceover=<run>]
//   for example v18. With a narration run, the captions follow the voice's own word timings
//   (its words.json), exactly as the film's burned-in subtitles do. Captions apply to both tones.
import { writeFileSync } from "node:fs";
import path from "node:path";

import { loadNarrationWordTimings } from "./film-caption-timing.mjs";

const VERSION = process.argv.find((argument) => /^v\d+$/.test(argument));
if (!VERSION) throw new Error("Give the film's version, for example v12.");
const VOICEOVER = process.argv.find((argument) => argument.startsWith("--voiceover="))?.slice(12);
const ROOT = path.resolve(import.meta.dirname, "../..");
const OUT = path.join(ROOT, "design/youtube/assets");
const rev = await import(path.join(ROOT, "frontend/src/blocks/films/darkFilmRevision.ts"));
const tour = await import(path.join(ROOT, "frontend/src/blocks/films/conceptTour.ts"));
const { captionCues, captionText } = await import(path.join(ROOT, "frontend/src/blocks/films/filmCaptions.ts"));

const stamp = (s) => {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000), sec = Math.floor((ms % 60000) / 1000), r = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")},${String(r).padStart(3, "0")}`;
};
const clock = (s) => { const w = Math.floor(s); return `${Math.floor(w / 60)}:${String(w % 60).padStart(2, "0")}`; };

// Every narrated line, opening and body alike, captioned as it is said: what is spoken, not typed.
const timings = VOICEOVER ? await loadNarrationWordTimings(path.resolve(VOICEOVER), rev.DARK_FILM_NARRATION) : null;
if (VOICEOVER && !timings) throw new Error(`No words.json in ${VOICEOVER}; run scripts/transcribe-voiceover.py first.`);
const lines = rev.DARK_FILM_NARRATION.map(({ speech, start, until }) => ({ speech, start, until }));
const cues = captionCues(lines, timings);
const toSrt = (list) => list.map((cue, i) => `${i + 1}\n${stamp(cue.start)} --> ${stamp(cue.end)}\n${captionText(cue)}\n`).join("\n");
const trailer = cues.filter((cue) => cue.start < rev.DARK_OPENING_SECONDS);
console.log(`${cues.length} caption cues (${trailer.length} in the opening), ${timings ? "timed to the voice" : "estimated timing"}`);

// Trailer: the opening, then the closing mark.
writeFileSync(path.join(OUT, `dot-opening-trailer-${VERSION}.en.srt`), toSrt(trailer));
// YouTube needs chapters of ten seconds or more, so the opening mark belongs to the first one.
const trailerChapters = rev.DARK_TRAILER_SHOTS.filter((shot) => shot.kind !== "mark")
  .map((shot, index) => `${index ? clock(shot.start) : "0:00"} ${shot.label}`);

// Full film.
const filmChapters = ["0:00 Opening"];
for (const part of tour.CONCEPT_TOUR) {
  if (part.kind === "scene") continue;
  const at = part.start - (tour.TOUR_OPENING_SECONDS - rev.DARK_OPENING_SECONDS);
  if (part.kind === "concept") filmChapters.push(`${clock(at)} ${part.film.node.title}`);
  else if (part.kind === "interlude") filmChapters.push(`${clock(at)} ${part.interlude.name}`);
  else filmChapters.push(`${clock(at)} Closing`);
}
writeFileSync(path.join(OUT, `concept-film-full-16x9-${VERSION}.en.srt`), toSrt(cues));

const chapters = { trailer: { duration: clock(rev.DARK_OPENING_SECONDS + rev.DARK_CLOSING_MARK_SECONDS), chapters: trailerChapters }, full: { duration: clock(rev.DARK_FILM_SECONDS), chapters: filmChapters } };
writeFileSync(path.join(OUT, `dot-films-${VERSION}-chapters.json`), `${JSON.stringify(chapters, null, 2)}\n`);
console.log(JSON.stringify(chapters, null, 2));

