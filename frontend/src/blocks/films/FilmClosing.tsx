import { useId, useMemo } from "react";

import filmsData from "../../content/films.json";
import { TypedText } from "./ConceptFrame";
import { CLOSING_TYPING } from "./conceptTour";
import { FilmAtmosphere, Figure, type FilmCaptions } from "./DarkFilmTrailer";
import { PALETTES, TrailerPalette, type FilmTone } from "./filmPalette";
import { captionCues, estimatedWordTimings, type CaptionLine, type CaptionTimings } from "./filmCaptions";
import { FilmSubtitles } from "./FilmSubtitles";

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (t: number, start: number, end: number) => {
  const value = clamp01((t - start) / (end - start));
  return value * value * (3 - 2 * value);
};
const lerp = (from: number, to: number, amount: number) => from + (to - from) * amount;
const drawn = (progress: number) => ({ pathLength: 1, strokeDasharray: 1, strokeDashoffset: 1 - progress });

/* The person stands where the opening drew them; the figure's chest sits this far above its centre. */
const PERSON = { x: 800, y: 430 } as const;
const FIGURE_SCALE = 1.55;
const CHEST_Y = PERSON.y - 36 * FIGURE_SCALE;
const FEET_Y = PERSON.y + 171 * FIGURE_SCALE;
/** Others doing the same work, further off: smaller, and standing a little higher on the floor. */
const OTHERS = [
  { x: 470, depth: 0.62, delay: 0 },
  { x: 1135, depth: 0.6, delay: 0.25 },
  { x: 205, depth: 0.46, delay: 0.5 },
  { x: 1395, depth: 0.47, delay: 0.7 },
  { x: -10, depth: 0.36, delay: 0.95 },
  { x: 1610, depth: 0.36, delay: 1.1 },
].map((other) => {
  const feet = FEET_Y - (1 - other.depth) * 110;
  return { ...other, feet, chest: feet - (171 + 36) * FIGURE_SCALE * other.depth };
});

/**
 * The film's closing: "Become a student of your own experience." The person from the opening
 * draws themselves again from a point of light; as others are given room, others appear with the
 * same light; the ring that closed around the person in the opening opens; and threads join them.
 * Every motion follows the words as they are said (L1: one calm movement at a time).
 */
export function FilmClosingScene({ seconds, line, still = false, tone = "dark", captions = "typed", captionTimings }: {
  /** Film seconds. */
  seconds: number;
  /** The closing narration: what is said, and when its turn begins and ends. */
  line: CaptionLine;
  still?: boolean;
  tone?: FilmTone;
  captions?: FilmCaptions;
  captionTimings?: CaptionTimings | null;
}) {
  const uid = useId().replace(/[^\w-]/g, "");
  const { jade, ink, gold, clay } = PALETTES[tone];
  const t = still ? line.until - 1.2 : seconds;
  const words = line.speech.split(/\s+/);
  const times = useMemo(() => {
    const aligned = captionTimings?.[line.speech];
    return aligned && aligned.length === words.length ? aligned : estimatedWordTimings(line);
  }, [captionTimings, line, words.length]);
  const cues = useMemo(() => captionCues([line], captionTimings), [captionTimings, line]);
  const at = (word: string) => times[Math.max(0, words.indexOf(word))].start;
  const begin = at("Become");
  const help = at("Help");
  const same = at("same.");
  const together = at("We");

  const presence = smooth(t, line.start - 0.6, line.start + 0.4);
  const breath = 1 + 0.1 * Math.sin((t - line.start) * 1.6);
  const person = smooth(t, begin - 0.1, begin + 2.2);
  // The ring that closed around the person in the opening opens to make room.
  const ring = smooth(t, line.start, begin + 0.6) * (1 - smooth(t, together + 1.2, together + 2.6));
  const open = smooth(t, help, help + 1.8);
  const others = (delay: number) => smooth(t, help + 0.3 + delay, help + 1.9 + delay);
  const lit = smooth(t, same - 0.2, same + 0.8);
  const threads = smooth(t, together, together + 1.8);
  const warmth = smooth(t, together + 0.6, together + 3);
  // The view widens from the person to everyone it has made room for, then holds.
  const widen = smooth(t, help - 0.2, together + 2.4);
  const s = lerp(1.32, 0.86, widen);
  const cy = lerp(CHEST_Y + 70, PERSON.y + 30, widen);
  const world = `translate(800 450) scale(${s.toFixed(4)}) translate(-800 ${(-cy).toFixed(2)})`;
  const leave = 1 - smooth(t, line.until - 0.9, line.until);
  const gap = 70 * open;
  const ringR = 300;
  const ringArc = (from: number, to: number) => {
    const a = (from * Math.PI) / 180;
    const b = (to * Math.PI) / 180;
    const large = to - from > 180 ? 1 : 0;
    return `M${PERSON.x + Math.cos(a) * ringR} ${CHEST_Y + Math.sin(a) * ringR}A${ringR} ${ringR} 0 ${large} 1 ${PERSON.x + Math.cos(b) * ringR} ${CHEST_Y + Math.sin(b) * ringR}`;
  };
  // Without the voice, the line types where the narration would say it, with its own keys.
  const typed = { ...CLOSING_TYPING.title, start: line.start, end: line.start + CLOSING_TYPING.title.end - CLOSING_TYPING.title.start };
  return (
    <TrailerPalette.Provider value={PALETTES[tone]}>
      <section className="dark-trailer" aria-label={filmsData.conceptTour.closing.title} data-film-closing>
        <p className="sr-only">{filmsData.conceptTour.closing.description}</p>
        <div className="dark-trailer-scene" style={{ opacity: leave }}>
          <div className="dark-trailer-stage">
            <svg className="dark-trailer-drawing" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
              <defs>
                <radialGradient id={`${uid}-light`}>
                  <stop offset="0" stopColor={jade} stopOpacity=".7" />
                  <stop offset=".4" stopColor={jade} stopOpacity=".18" />
                  <stop offset="1" stopColor={jade} stopOpacity="0" />
                </radialGradient>
                <radialGradient id={`${uid}-warm`}>
                  <stop offset="0" stopColor={gold} stopOpacity=".4" />
                  <stop offset=".5" stopColor={gold} stopOpacity=".08" />
                  <stop offset="1" stopColor={gold} stopOpacity="0" />
                </radialGradient>
              </defs>
              <g transform={world}>
                <circle cx={PERSON.x} cy={CHEST_Y} r={520} fill={`url(#${uid}-warm)`} opacity={0.55 * warmth} />
                {/* The ring the opening closed around the person, opening at the top. */}
                {ring > 0.001 && (
                  <path d={ringArc(-90 + gap / 2 + 0.01, 270 - gap / 2)} fill="none" stroke={clay} strokeWidth={1.8 / s}
                    strokeDasharray={`${2.5 / s} ${9 / s}`} strokeLinecap="round" opacity={0.75 * ring} />
                )}
                {/* Threads between everyone, drawn from the person outward. */}
                {threads > 0.001 && OTHERS.map((other, k) => {
                  const lift = 90 + 40 * other.depth;
                  return (
                    <path key={k} d={`M${PERSON.x} ${CHEST_Y}Q${(PERSON.x + other.x) / 2} ${Math.min(CHEST_Y, other.chest) - lift} ${other.x} ${other.chest}`}
                      fill="none" stroke={gold} strokeWidth={1.6 / s} strokeLinecap="round" opacity={0.7 * others(other.delay)}
                      {...drawn(smooth(threads, k * 0.08, 0.55 + k * 0.08))} />
                  );
                })}
                {OTHERS.map((other, k) => {
                  const shown = others(other.delay);
                  if (shown <= 0.001) return null;
                  const sway = 0.04 * Math.sin(t * 1.3 + k);
                  return (
                    <g key={k} opacity={0.82 * shown}>
                      <g transform={`translate(${other.x} ${other.feet}) scale(${other.depth}) translate(${-other.x} ${-FEET_Y})`}>
                        <Figure x={other.x} y={PERSON.y} px={2.2} cameraScale={s * other.depth} progress={shown} opacity={0.72} />
                      </g>
                      <circle cx={other.x} cy={other.chest} r={(40 + 30 * lit) * other.depth} fill={`url(#${uid}-light)`} opacity={0.4 + 0.6 * lit} />
                      <circle cx={other.x} cy={other.chest} r={(5 + 2 * lit) * (1 + sway)} fill={jade} opacity={0.5 + 0.5 * lit} />
                    </g>
                  );
                })}
                {/* The point of light the person is drawn from, as in the film's first scene. */}
                <circle cx={PERSON.x} cy={CHEST_Y} r={(110 + 40 * warmth) * breath} fill={`url(#${uid}-light)`} opacity={presence} />
                {person > 0.001 && <Figure x={PERSON.x} y={PERSON.y} px={2.6} cameraScale={s} progress={person} opacity={0.35 + 0.65 * person} />}
                <circle cx={PERSON.x} cy={CHEST_Y} r={8 * breath} fill={jade} opacity={presence} />
                <circle cx={PERSON.x} cy={CHEST_Y} r={2.6} fill={ink} opacity={presence} />
              </g>
            </svg>
          </div>
        </div>
        <FilmAtmosphere seconds={t} tone={tone} />
        <div className="dark-trailer-words" style={{ opacity: leave }}>
          {captions === "spoken" ? (
            <FilmSubtitles t={t} cues={cues} />
          ) : (
            <p className="dark-trailer-line" style={{ opacity: smooth(t, typed.start - 0.3, typed.start) }}>
              <TypedText line={typed} time={t} caret />
            </p>
          )}
        </div>
      </section>
    </TrailerPalette.Provider>
  );
}
