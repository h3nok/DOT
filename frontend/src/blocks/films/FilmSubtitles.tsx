import { Fragment, useMemo } from "react";

import { captionIndexAt, type CaptionCue, type CaptionLine, type CaptionWord } from "./filmCaptions";

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (t: number, start: number, end: number) => {
  const value = clamp01((t - start) / (end - start));
  return value * value * (3 - 2 * value);
};
/** Consecutive cues closer than this cut straight from one to the next, as subtitles should. */
const JOINED = 0.12;

/**
 * A row of words, each rising softly into place as it is said, with the line's pull-quote
 * phrase set in emphasis. `said` gives the moment each word in the row is spoken.
 */
function Row({ words, said, t }: { words: readonly CaptionWord[]; said: readonly number[]; t: number }) {
  // Consecutive words of the pull-quote phrase share one emphasis, so it reads as a phrase.
  const runs: { emphasis: boolean; words: { word: CaptionWord; at: number; index: number }[] }[] = [];
  words.forEach((word, index) => {
    const last = runs.at(-1);
    const item = { word, at: said[index], index };
    if (last && last.emphasis === word.emphasis) last.words.push(item);
    else runs.push({ emphasis: word.emphasis, words: [item] });
  });
  const draw = ({ word, at, index }: { word: CaptionWord; at: number; index: number }) => {
    const shown = smooth(t, at - 0.06, at + 0.26);
    const style = shown >= 1 ? undefined : { opacity: shown, transform: `translateY(${((1 - shown) * 0.16).toFixed(3)}em)`, filter: shown < 0.6 ? `blur(${((0.6 - shown) * 3).toFixed(2)}px)` : undefined };
    return (
      <Fragment key={index}>
        {index > 0 && !word.glue && " "}
        <span className="film-subtitle-word" style={style}>{word.text}</span>
      </Fragment>
    );
  };
  return (
    <span className="film-subtitle-row">
      {runs.map((run, k) => (run.emphasis ? <em key={k}>{run.words.map(draw)}</em> : <Fragment key={k}>{run.words.map(draw)}</Fragment>))}
    </span>
  );
}

/** When each word of a cue is said: spread across the cue by its place in the text, as speech is. */
function wordTimes(cue: CaptionCue) {
  const words = cue.rows.flat();
  const total = words.reduce((sum, word) => sum + word.text.length + 1, 0);
  const span = (cue.end - cue.start) * 0.86;
  let offset = 0;
  return words.map((word) => {
    const at = cue.start + (offset / total) * span;
    offset += word.text.length + 1;
    return at;
  });
}

/**
 * The narration's subtitles, burned into the exported film: one or two balanced rows at a time,
 * shown as each phrase is said. Above them, whose claim it is; beneath a quotation, its source.
 */
export function FilmSubtitles({ t, cues, label }: {
  t: number;
  cues: readonly CaptionCue[];
  /** Whose claim the words are, held steady over a run of lines. */
  label?: { text: string; voice: string; opacity: number };
}) {
  // Each quoted line keeps its source on screen from its first cue to its last.
  const quoted = useMemo(() => {
    const spans = new Map<CaptionLine, { start: number; end: number }>();
    for (const cue of cues) {
      if (!cue.line.cite) continue;
      const span = spans.get(cue.line);
      if (span) span.end = cue.end;
      else spans.set(cue.line, { start: cue.start, end: cue.end });
    }
    return [...spans].map(([line, span]) => ({ cite: line.cite!, ...span }));
  }, [cues]);
  const index = captionIndexAt(cues, t);
  const cue = index >= 0 ? cues[index] : undefined;
  let opacity = 0;
  if (cue) {
    const before = cues[index - 1];
    const after = cues[index + 1];
    const fadeIn = before && cue.start - before.end < JOINED ? 1 : smooth(t, cue.start - 0.04, cue.start + 0.14);
    const fadeOut = after && after.start - cue.end < JOINED ? 1 : 1 - smooth(t, cue.end - 0.18, cue.end);
    opacity = fadeIn * fadeOut;
  }
  const source = quoted.find(({ start, end }) => t >= start && t < end);
  const sourceOpacity = source ? smooth(t, source.start + 0.3, source.start + 0.8) * (1 - smooth(t, source.end - 0.2, source.end)) : 0;
  if (!cue && !(label && label.opacity > 0.001)) return null;
  return (
    <div className="film-subtitles">
      {label && label.opacity > 0.001 && (
        <span className={`dark-trailer-voice dark-trailer-voice--${label.voice}`} style={{ opacity: label.opacity }}>{label.text}</span>
      )}
      {cue && (
        <p className="film-subtitle" data-subtitle-start={cue.start.toFixed(2)} style={{ opacity }}>
          {(() => {
            const times = wordTimes(cue);
            let first = 0;
            return cue.rows.map((row, rowIndex) => {
              const said = times.slice(first, first + row.length);
              first += row.length;
              return <Row key={rowIndex} words={row} said={said} t={t} />;
            });
          })()}
        </p>
      )}
      {source && sourceOpacity > 0.001 && <span className="film-subtitle-cite" style={{ opacity: sourceOpacity }}>— {source.cite}</span>}
    </div>
  );
}
