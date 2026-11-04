import { conceptTyping } from "./conceptFilms";
import {
  CLOSING_TYPING,
  CONCEPT_TOUR,
  TOUR_CONCEPT_BEATS,
  sceneTyping,
  tourPlace,
  CONCEPT_TOUR_KEYSTROKES,
  CONCEPT_TOUR_SECONDS,
  CONCEPT_TOUR_STARTS,
  TOUR_OPENING_SECONDS,
  describeTourTime,
  tourPartAt,
} from "./conceptTour";
import type { TypedLine } from "./filmTime";
import type { Keystroke } from "./TypewriterSound";
import filmsData from "../../content/films.json";

/**
 * Reading pace for the trailer's words. Each line types at a calm speed, then holds long
 * enough to be read twice, and every line is followed by a moment with no words at all.
 * L1/L8: calm, and honest about what each line claims; L10: one line at a time.
 */
export const TRAILER_READING = {
  /** Typing speed, characters per second: slower than reading, so the eye keeps up. */
  charsPerSecond: 15,
  /** How long a typed line stays: a base, plus time for its length, never under the minimum. */
  holdSeconds: 0.9,
  holdPerChar: 0.03,
  minHoldSeconds: 2,
  /** The empty pause between one line leaving and the next arriving. */
  gapSeconds: 0.6,
  /** The picture alone, after a shot's last line, before the next shot. */
  tailSeconds: 1,
} as const;

/** Whose claim a line is: DOT's proposal, or the prevailing view it examines. */
export type TrailerVoice = "dot" | "prevailing";

/** A line with its own voice, or a quotation with its source. */
interface ScriptLine {
  text: string;
  voice?: TrailerVoice;
  cite?: string;
  /** Extra seconds the line stays, in silence, so it can land. */
  pause?: number;
  /** With the author's voice, the line appears as a pull quote: whole (true), or just this part of it. */
  card?: boolean | string;
  /** How the narration says the line, where that differs from how it reads (a name, say). */
  say?: string;
}

interface ShotScript {
  kind: string;
  label: string;
  description: string;
  /** The shortest this shot may run; it stretches to fit the words. */
  design: number;
  /** The part of the drawing's own clock this shot plays. Other shots have their own pictures. */
  drawing?: readonly [number, number];
  /** Picture alone before the first line. */
  lead: number;
  lines: readonly (string | ScriptLine)[];
  /** Marks the shot's lines as one voice, labelled above them, so claims are never confused. */
  voice?: TrailerVoice;
  /** Extra stillness after the last line. */
  linger?: number;
}

/** The trailer's shots, one idea each, kept in content so the site's prerender reads the same words. */
const TRAILER_KINDS = ["mark", "present", "normal", "confused", "erosion", "health", "inherited", "unfulfilled", "lenses", "turn", "purpose", "design", "architecture", "pause", "title"] as const;
export type DarkTrailerShotKind = (typeof TRAILER_KINDS)[number];

const isVoice = (value: unknown): value is TrailerVoice => value === "dot" || value === "prevailing";

/**
 * The opening trailer: the DOT mark, then something is happening—one person draws themselves from
 * a point of light, and the condition is recognized before the system. The picture stays with
 * them while the author's script widens: an ordinary day → what we call progress → moral erosion
 * (the AMM's own illustration) → the establishment's part → the culture inside you → why it
 * persists → two lenses (the Manifesto outward, DOT inward) → where to begin → the purpose →
 * DOT's proposal → the opening. The words are the author's and his books' (content/films.json),
 * with DOT's proposals marked and quoted lines sourced.
 */
const SCRIPT: readonly ShotScript[] = filmsData.trailer.shots.map((shot, index) => {
  if (shot.kind !== TRAILER_KINDS[index]) throw new Error(`Trailer shot ${index} must be "${TRAILER_KINDS[index]}", not "${shot.kind}".`);
  const voice = "voice" in shot && isVoice(shot.voice) ? shot.voice : undefined;
  return {
    kind: shot.kind,
    label: shot.label,
    description: shot.description,
    design: shot.design,
    drawing: "drawing" in shot ? (shot.drawing as unknown as readonly [number, number]) : undefined,
    lead: shot.lead,
    linger: "linger" in shot ? shot.linger : undefined,
    voice,
    lines: (shot.lines as readonly (string | { text: string; voice?: string; cite?: string; pause?: number; card?: boolean | string; say?: string })[]).map((line) =>
      typeof line === "string" ? line : { text: line.text, voice: isVoice(line.voice) ? line.voice : undefined, cite: line.cite, pause: line.pause, card: line.card, say: line.say },
    ),
  };
});

export interface DarkTrailerShot {
  kind: DarkTrailerShotKind;
  label: string;
  description: string;
  start: number;
  end: number;
  design: number;
  /** Where this shot's drawing begins and how long it runs, on the drawing's own clock. */
  designStart: number;
  drawingLength: number;
}

/** Every word on screen in the trailer, in film seconds. */
export interface TrailerLine extends TypedLine {
  shot: DarkTrailerShotKind;
  /** When the line leaves the screen. */
  until: number;
  role: "line" | "title" | "subtitle";
  voice?: TrailerVoice;
  /** The source of a quotation, shown beneath it once it is typed. */
  cite?: string;
  /** The pull quote shown when the author's voice carries the line; most lines show none. */
  card?: string;
  /** What the narration says. */
  speech: string;
}

function buildTrailer() {
  const { charsPerSecond, holdSeconds, holdPerChar, minHoldSeconds, gapSeconds, tailSeconds } = TRAILER_READING;
  const shots: DarkTrailerShot[] = [];
  const lines: TrailerLine[] = [];
  let at = 0;
  for (const script of SCRIPT) {
    const kind = script.kind as DarkTrailerShotKind;
    const title = kind === "title";
    let cursor = at + script.lead;
    const shotLines: TrailerLine[] = [];
    script.lines.forEach((entry, index) => {
      const { text, voice = script.voice, cite, pause = 0, card, say } = typeof entry === "string" ? { text: entry } as ScriptLine : entry;
      // A pull quote is the narrator's own words, never a paraphrase.
      if (typeof card === "string" && !text.includes(card)) throw new Error(`"${card}" is not part of "${text}".`);
      const start = cursor;
      const end = start + text.length / charsPerSecond;
      // A quotation holds a little longer, so its source can be read too.
      const until = end + Math.max(minHoldSeconds, holdSeconds + holdPerChar * text.length) + (cite ? 1.6 : 0) + pause;
      const role = title ? (index === 0 ? "title" : "subtitle") : "line";
      shotLines.push({ shot: kind, text, start, end, charsPerSecond, until, role, voice, cite, card: card === true ? text : card || undefined, speech: say ?? text });
      // The title stays while its subtitle types beneath it; spoken lines take turns.
      cursor = title ? end + gapSeconds : until + gapSeconds;
    });
    // A shot without words holds its picture for its lead, or its choreography, whichever is longer.
    const last = shotLines.at(-1);
    let end = Math.max(at + script.design, last ? last.until + (script.linger ?? 0) + tailSeconds : at + script.lead + tailSeconds);
    // A whole-second hand-off keeps the seventeen concepts on exact film seconds.
    if (title) end = Math.ceil(end);
    if (title) for (const typed of shotLines) typed.until = end;
    lines.push(...shotLines);
    shots.push({ kind, label: script.label, description: script.description, start: at, end, design: script.design, designStart: script.drawing?.[0] ?? 0, drawingLength: script.drawing ? script.drawing[1] - script.drawing[0] : 0 });
    at = end;
  }
  return { shots, lines };
}

const TRAILER = buildTrailer();

export const DARK_TRAILER_SHOTS: readonly DarkTrailerShot[] = TRAILER.shots;
export const DARK_TRAILER_LINES: readonly TrailerLine[] = TRAILER.lines;

/** Lines that finish with a soft bell: the proposal, the responsibility, the options, and the hand-off. */
const BELL_AFTER = new Set([
  "DOT asks what it would mean for the person inside that arrangement to develop, rather than merely adapt.",
  "It proposes that your living body is your interface to a Reality Frame, a shared world of rules and consequences, not the whole of what you are.",
  "Freedom is participation in the creation of possibility. That includes making room for someone else’s freedom.",
  "A school of thought for examining experience and expanding awareness.",
]);

export const DARK_OPENING_SECONDS = DARK_TRAILER_SHOTS.at(-1)!.end;
const SHIFT = TOUR_OPENING_SECONDS - DARK_OPENING_SECONDS;
/** Where the concepts and their closing end, and the DOT mark holds to the film's last frame. */
export const DARK_FILM_BODY_END = CONCEPT_TOUR_SECONDS - SHIFT;
/** Long enough for an end screen to offer the next film and the book beside the mark. */
export const DARK_CLOSING_MARK_SECONDS = 15;
export const DARK_FILM_SECONDS = DARK_FILM_BODY_END + DARK_CLOSING_MARK_SECONDS;
export const DARK_FILM_STARTS = [0, ...CONCEPT_TOUR_STARTS.filter((at) => at >= TOUR_OPENING_SECONDS).map((at) => at - SHIFT), DARK_FILM_BODY_END];
/** Every section of the film for its progress line: each trailer shot, then each concept. */
export const DARK_FILM_SECTIONS = [...DARK_TRAILER_SHOTS.map((shot) => shot.start), ...DARK_FILM_STARTS.slice(1)];

export const darkTrailerShot = (seconds: number): DarkTrailerShot =>
  DARK_TRAILER_SHOTS.find((shot) => seconds < shot.end) ?? DARK_TRAILER_SHOTS.at(-1)!;

/** The drawing's own clock at a film second: each shot's choreography, stretched to its words. */
export function trailerDrawingTime(seconds: number): number {
  const shot = darkTrailerShot(seconds);
  const local = Math.min(shot.end - shot.start, Math.max(0, seconds - shot.start));
  return shot.designStart + local * (shot.drawingLength / (shot.end - shot.start));
}

/** The film second at which the drawing reaches a moment on its own clock. */
export function trailerFilmTime(designSeconds: number): number {
  const shot = DARK_TRAILER_SHOTS.find((item) => item.drawingLength && designSeconds >= item.designStart && designSeconds < item.designStart + item.drawingLength) ?? DARK_TRAILER_SHOTS.at(-1)!;
  const local = Math.min(shot.drawingLength, Math.max(0, designSeconds - shot.designStart));
  return shot.start + local * ((shot.end - shot.start) / shot.drawingLength);
}

/** The American Millennial Manifesto's own illustrations, each slowly explored ([x, y, scale] from → to). */
export const TRAILER_PLATES = {
  erosion: { src: "/amm/media/erosion-1536.webp", images: ["/amm/media/erosion-1536.webp"] },
  lenses: {
    src: "/amm/media/host-at-home-v1-1536.webp",
    // The Host at home, its anatomy, and the Host before a mirror: taken apart and put back together.
    images: ["/amm/media/host-at-home-v1-1536.webp", "/amm/media/host-anatomy-v2-1536.webp", "/amm/media/host-reflection-1536.webp"],
  },
} as const;
/** Every illustration the film uses, loaded before the exporter starts and after Play on the site. */
export const TRAILER_PLATE_IMAGES: readonly string[] = [...new Set(Object.values(TRAILER_PLATES).flatMap(({ images }) => images))];

/** The heartbeat under the question, on the drawing's clock, and where each falls in the film. */
export const TRAILER_HEARTBEATS_DESIGN = Array.from({ length: 13 }, (_, beat) => 0.3 + beat * 0.52);
export const DARK_TRAILER_HEARTBEATS = TRAILER_HEARTBEATS_DESIGN.map(trailerFilmTime);

function buildTrailerKeystrokes(): Keystroke[] {
  const keys: Keystroke[] = [];
  for (const typed of DARK_TRAILER_LINES) {
    for (let i = 0; i < typed.text.length; i++) {
      keys.push({ at: typed.start + (i + 1) / typed.charsPerSecond, kind: typed.text[i] === " " ? "space" : "key" });
    }
    if (BELL_AFTER.has(typed.text)) keys.push({ at: typed.end + 0.15, kind: "bell" });
  }
  return keys.sort((a, b) => a.at - b.at);
}

export const DARK_TRAILER_KEYSTROKES: readonly Keystroke[] = buildTrailerKeystrokes();

/** The trailer's few typed words, then every keystroke of the seventeen concepts. */
/** The closing shows only its title, so the keys of the tour's closing eyebrow fall silent. */
const CLOSING_EYEBROW_KEYS = (() => {
  const closing = CONCEPT_TOUR.at(-1)!;
  return { from: closing.start, to: closing.start + CLOSING_TYPING.title.start };
})();
export const DARK_FILM_KEYSTROKES: readonly Keystroke[] = [
  ...DARK_TRAILER_KEYSTROKES,
  ...CONCEPT_TOUR_KEYSTROKES
    .filter((key) => key.at >= TOUR_OPENING_SECONDS && !(key.at >= CLOSING_EYEBROW_KEYS.from && key.at < CLOSING_EYEBROW_KEYS.to))
    .map((key) => ({ ...key, at: key.at - SHIFT })),
];

export const originalDarkFilmTime = (seconds: number) => Math.min(CONCEPT_TOUR_SECONDS, seconds + SHIFT);
export const describeDarkFilmTime = (seconds: number) => {
  if (seconds < DARK_OPENING_SECONDS) return `Opening: ${darkTrailerShot(seconds).label}`;
  return seconds < DARK_FILM_BODY_END ? describeTourTime(originalDarkFilmTime(seconds)) : "DOT";
};

/**
 * The film in segments the exporter renders and caches one at a time: each trailer shot, each
 * concept, interlude and closing, and the closing mark. Boundaries are the film's own section starts.
 */
export const DARK_FILM_SEGMENTS: readonly { id: string; label: string; start: number; end: number }[] = [
  ...DARK_TRAILER_SHOTS.map((shot) => ({ id: shot.kind, label: shot.label, start: shot.start, end: shot.end })),
  ...DARK_FILM_STARTS.slice(1).map((start, index, starts) => {
    const end = starts[index + 1] ?? DARK_FILM_SECONDS;
    if (start >= DARK_FILM_BODY_END) return { id: "closing-mark", label: "DOT", start, end };
    const part = tourPartAt(originalDarkFilmTime(start));
    const id = part.kind === "concept" ? part.film.id : part.kind === "interlude" ? part.interlude.id : part.kind;
    return { id, label: describeDarkFilmTime(start), start, end };
  }),
];

/** Where the author's script says a concept, an interlude or the closing differently from how it is written. */
const SPOKEN = filmsData.trailer.narration;
const SPOKEN_DEFINITIONS: Readonly<Record<string, string>> = SPOKEN.concepts;
const SPOKEN_INTERLUDES: Readonly<Record<string, string>> = "interludes" in SPOKEN && SPOKEN.interludes ? (SPOKEN.interludes as Readonly<Record<string, string>>) : {};

/**
 * Everything the author's voice reads, in film seconds: each typed line of the opening, then each
 * concept's name and definition (its analogy stays on screen to read), the interludes, and the
 * closing line. `text` is what the narration manifest matches.
 */
export const DARK_FILM_NARRATION: readonly { text: string; speech: string; start: number; until: number }[] = [
  ...DARK_TRAILER_LINES.map(({ text, speech, start, until }) => ({ text, speech, start, until })),
  ...CONCEPT_TOUR.filter((part) => part.start >= TOUR_OPENING_SECONDS).flatMap((part) => {
    const at = part.start - SHIFT;
    const until = part.end - SHIFT;
    if (part.kind === "concept") {
      const typing = conceptTyping(part.film, TOUR_CONCEPT_BEATS, tourPlace(part.position));
      const text = `${part.film.node.title}. ${part.film.node.oneLine}`;
      const said = SPOKEN_DEFINITIONS[part.film.id];
      return [{ text, speech: said ? `${part.film.node.title}. ${said}` : text, start: at + typing.name.start, until }];
    }
    if (part.kind === "interlude") {
      const speech = SPOKEN_INTERLUDES[part.interlude.id] ?? SPOKEN.interlude;
      return [{ text: part.interlude.title, speech, start: at + sceneTyping(part.interlude).title.start, until }];
    }
    if (part.kind === "closing") {
      const text = filmsData.conceptTour.closing.title;
      return [{ text, speech: SPOKEN.closing, start: at + CLOSING_TYPING.title.start, until }];
    }
    return [];
  }),
];
