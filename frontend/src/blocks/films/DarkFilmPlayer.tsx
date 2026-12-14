import { DoWordmark } from "../../shared/DoWordmark";
import { useReducedMotion } from "../../organism/signals/useReducedMotion";
import filmsData from "../../content/films.json";
import { ConceptTourFrame } from "./ConceptTourPlayer";
import { DarkFilmTrailer, FilmClosingMark, type FilmCaptions, type FilmTone } from "./DarkFilmTrailer";
import { FilmBackdrop } from "./FilmBackdrop";
import { DrawnFilmPlayer } from "./DrawnFilmPlayer";
import { FilmProgress } from "./FilmProgress";
import {
  DARK_FILM_BODY_END,
  DARK_FILM_KEYSTROKES,
  DARK_FILM_SECONDS,
  DARK_FILM_SECTIONS,
  DARK_FILM_STARTS,
  DARK_OPENING_SECONDS,
  DARK_FILM_NARRATION,
  DARK_TRAILER_LINES,
  darkTrailerShot,
  describeDarkFilmTime,
  originalDarkFilmTime,
} from "./darkFilmRevision";
import { tourPartAt } from "./conceptTour";
import type { CaptionLine, CaptionTimings } from "./filmCaptions";
import { FilmClosingScene } from "./FilmClosing";
import { formatDuration } from "./filmTime";
import "./films.css";
import "./dark-film.css";

const TOUR = filmsData.conceptTour;

/** The closing narration, its title line in emphasis, for the closing scene's subtitles. */
const CLOSING_NARRATION = DARK_FILM_NARRATION.at(-1)!;
const CLOSING_LINE: CaptionLine = { speech: CLOSING_NARRATION.speech, start: CLOSING_NARRATION.start, until: CLOSING_NARRATION.until, card: TOUR.closing.title };

/** The frame shown before Play: the ordinary day, its first line typed. */
export const DARK_FILM_POSTER_SECONDS = DARK_TRAILER_LINES.find((typed) => typed.shot === "normal")!.end + 0.4;

/**
 * One frame of the film: the opening trailer, then the seventeen concepts. `burnIn` draws the
 * film's progress line into the picture, for exported video only; players have their own.
 * `tone` sets the trailer's palette and the stage; the concepts follow the page's own theme,
 * so a light export is rendered with the page in its light theme.
 */
export function DarkFilmFrame({ seconds, still, burnIn = false, tone = "dark", captions = "typed", captionTimings }: {
  seconds: number; still: boolean; burnIn?: boolean; tone?: FilmTone; captions?: FilmCaptions;
  /** When each narrated word is said, for the subtitles of a narrated export. */
  captionTimings?: CaptionTimings | null;
}) {
  const opening = seconds < DARK_OPENING_SECONDS;
  const closing = seconds >= DARK_FILM_BODY_END;
  // The film's closing returns to the person from its opening.
  const closingScene = !opening && !closing && tourPartAt(originalDarkFilmTime(seconds)).kind === "closing";
  return (
    <div className={`dark-film-frame${opening || closing || closingScene ? " dark-film-frame--trailer" : ""}`} data-film-tone={tone} data-dark-film-render>
      <div className="dark-film-signature" aria-hidden="true">
        <DoWordmark compact />
        <span>Digital Organism Theory</span>
      </div>
      {opening && <DarkFilmTrailer seconds={seconds} still={still} tone={tone} captions={captions} captionTimings={captionTimings} />}
      {closing && <FilmClosingMark seconds={seconds - DARK_FILM_BODY_END} still={still} tone={tone} links={!burnIn} />}
      {closingScene && <FilmClosingScene seconds={seconds} line={CLOSING_LINE} still={still} tone={tone} captions={captions} captionTimings={captionTimings} />}
      {!opening && !closing && !closingScene && <FilmBackdrop seconds={seconds} still={still} tone={tone} />}
      {!opening && !closing && !closingScene && (
        <div className="dark-film-lesson concept-tour">
          <ConceptTourFrame frame={originalDarkFilmTime(seconds)} still={still} />
        </div>
      )}
      <div className="dark-film-colophon" aria-hidden="true">
        <span>dotheory.org</span>
      </div>
      {burnIn && !closing && darkTrailerShot(seconds).kind !== "mark" && (
        <FilmProgress
          className="dark-film-progress"
          seconds={seconds}
          duration={DARK_FILM_SECONDS}
          sections={DARK_FILM_SECTIONS}
          warmUntil={DARK_OPENING_SECONDS}
        />
      )}
    </div>
  );
}

/**
 * The public film: the opening trailer, then every concept in the Concept Map. It is drawn in
 * the site's light or dark palette. Nothing plays or sounds until the reader presses
 * Play; it stops at its end and never moves on by itself (L3). Reduced motion shows each part
 * finished, without sound.
 */
export function DarkFilmPlayer() {
  const still = useReducedMotion();
  return (
    <div className="dark-film-scope dark-film-public">
      <DrawnFilmPlayer
        duration={DARK_FILM_SECONDS}
        posterTime={DARK_FILM_POSTER_SECONDS}
        playLabel={`Play ${TOUR.title} (${formatDuration(DARK_FILM_SECONDS)})`}
        resetKey="dark-film"
        className="dark-film-player"
        notches={DARK_FILM_STARTS.slice(1)}
        sections={DARK_FILM_SECTIONS}
        warmUntil={DARK_OPENING_SECONDS}
        chapters={{ starts: DARK_FILM_STARTS, noun: "part" }}
        describeTime={describeDarkFilmTime}
        keystrokes={still ? undefined : DARK_FILM_KEYSTROKES}
      >
        {(frame) => <DarkFilmFrame seconds={frame} still={still} />}
      </DrawnFilmPlayer>
    </div>
  );
}

