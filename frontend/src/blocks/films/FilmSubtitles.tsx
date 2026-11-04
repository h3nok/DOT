import { Fragment, useMemo } from "react";

import { captionIndexAt, type CaptionCue, type CaptionLine, type CaptionWord } from "./filmCaptions";

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const smooth = (t: number, start: number, end: number) => {
  const value = clamp01((t - start) / (end - start));
  return value * value * (3 - 2 * value);
};
/** Consecutive cues closer than this cut straight from one to the next, as subtitles should. */
const JOINED = 0.12;

/** A row of words, with the line's pull-quote phrase set in emphasis. */
function Row({ words }: { words: readonly CaptionWord[] }) {
  const runs: { emphasis: boolean; text: string; glue?: boolean }[] = [];
  for (const word of words) {
    const last = runs.at(-1);
    if (last && last.emphasis === word.emphasis) last.text += word.glue ? word.text : ` ${word.text}`;
    else runs.push({ emphasis: word.emphasis, text: word.text, glue: word.glue });
  }
  return (
    <span className="film-subtitle-row">
      {runs.map((run, index) => (
        <Fragment key={index}>
          {index > 0 && !run.glue && " "}
          {run.emphasis ? <em>{run.text}</em> : run.text}
        </Fragment>
      ))}
    </span>
  );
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
          {cue.rows.map((row, rowIndex) => <Row key={rowIndex} words={row} />)}
        </p>
      )}
      {source && sourceOpacity > 0.001 && <span className="film-subtitle-cite" style={{ opacity: sourceOpacity }}>— {source.cite}</span>}
    </div>
  );
}
