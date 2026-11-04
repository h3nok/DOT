/**
 * Subtitles for the narrated film: each spoken line cut into short, readable cues that appear as
 * the words are said. One model serves the burned-in subtitles and the YouTube caption file.
 * L1: calm, unhurried reading; L7: the approved script is shown, never a transcription.
 */

/** A line of narration, at the film second its take is placed. */
export interface CaptionLine {
  /** What the voice says; the subtitle shows exactly these words. */
  speech: string;
  /** When the line begins on the film's timeline (its take starts VOICE_DELAY later). */
  start: number;
  /** When the line's turn ends: no subtitle outlives it. */
  until: number;
  /** A phrase of the line set in emphasis, as the film's pull quote. */
  card?: string;
  /** The quoted work, shown small beneath its subtitles. */
  cite?: string;
}

export interface WordTiming { start: number; end: number }
/** Absolute timings of each whitespace-separated word, keyed by the line's speech. */
export type CaptionTimings = Readonly<Record<string, readonly WordTiming[]>>;

export interface CaptionWord {
  text: string;
  emphasis: boolean;
  /** Joined to the word before without a space: the second half of a word pair split at an em dash. */
  glue?: boolean;
}
export interface CaptionCue {
  line: CaptionLine;
  start: number;
  end: number;
  /** One or two rows, balanced, each no wider than CAPTION_ROW characters. */
  rows: readonly (readonly CaptionWord[])[];
}

/** The widest row, in characters: the broadcast convention, readable at a glance. */
export const CAPTION_ROW = 42;
/** Each take starts this long after its line begins. */
export const VOICE_DELAY = 0.1;
/** Silence at the head of each mastered take, before the first word. */
const TAKE_LEAD_IN = 0.05;
/** The narration's pace, for estimating word times when the take has not been transcribed. */
const ESTIMATED_CPS = 15.5;
/** The longest a cue stays up, and the most it can hold, so the eye never chases the voice. */
const MAX_CUE_SECONDS = 5.6;
/** Small words a row should not end on. */
const WEAK_ENDINGS = new Set(["a", "an", "the", "of", "to", "and", "or", "but", "so", "in", "on", "at", "for", "with", "by", "from", "as", "is", "are", "your", "our", "my", "its", "their", "that", "than", "into", "not", "we", "you", "i", "be", "can", "have", "has", "had", "will", "would", "could", "should", "been", "was", "were", "this", "these", "those", "which", "what", "who", "whom", "each", "every", "any", "some", "no"]);

/** The first word of a term that must stay with the next: Little c, Big C, Reality Frame, Reality Stream. */
const TERM_STARTS = new Set(["little", "big", "reality"]);

const rowText = (words: readonly { text: string; glue?: boolean }[]) =>
  words.map((word, index) => (index && !word.glue ? ` ${word.text}` : word.text)).join("");
const endsSentence = (text: string) => /[.!?]["”’']?$/.test(text);
const endsClause = (text: string) => /[,;:—]["”’']?$/.test(text);
const bare = (text: string) => text.toLowerCase().replace(/[^a-z']/g, "");

/** Word times spread across the line by length, from when the voice begins. */
export function estimatedWordTimings(line: Pick<CaptionLine, "speech" | "start">): WordTiming[] {
  const words = line.speech.split(/\s+/).filter(Boolean);
  let at = line.start + VOICE_DELAY + TAKE_LEAD_IN;
  return words.map((word) => {
    // A pause follows the end of a sentence or clause, as it does when spoken.
    const length = (word.length + 1) / ESTIMATED_CPS;
    const timing = { start: at, end: at + length * 0.92 };
    at += length + (endsSentence(word) ? 0.32 : endsClause(word) ? 0.14 : 0);
    return timing;
  });
}

/** The best one or two rows for some words, or null if they do not fit. */
export function wrapCaption<T extends { text: string; glue?: boolean }>(words: readonly T[], width = CAPTION_ROW): T[][] | null {
  if (!words.length) return null;
  if (rowText(words).length <= width) return [[...words]];
  const innerSentence = words.slice(0, -1).some((word) => endsSentence(word.text));
  let best: { rows: T[][]; score: number } | null = null;
  for (let cut = 1; cut < words.length; cut++) {
    const top = words.slice(0, cut);
    const bottom = words.slice(cut);
    const a = rowText(top).length;
    const b = rowText(bottom).length;
    if (a > width || b > width) continue;
    const ending = top.at(-1)!.text;
    let score = Math.abs(a - b) + (a > b ? 3 : 0);
    if (endsSentence(ending)) score -= 20;
    else if (endsClause(ending)) score -= 14;
    else score += 6;
    if (WEAK_ENDINGS.has(bare(ending))) score += 30;
    if (TERM_STARTS.has(bare(ending))) score += 60;
    // Two sentences in one cue break between them, not inside one.
    if (innerSentence && !endsSentence(ending)) score += 22;
    if (bottom.length === 1) score += 12;
    if (!best || score < best.score) best = { rows: [top, bottom], score };
  }
  return best?.rows ?? null;
}

interface TimedWord extends CaptionWord, WordTiming {}

/** How costly a cue is to read, or Infinity if it cannot be one. */
function cueCost(words: readonly TimedWord[], last: boolean, startsSentence: boolean): number {
  const rows = wrapCaption(words);
  const span = words.at(-1)!.end - words[0].start;
  if (!rows || span > MAX_CUE_SECONDS) return Infinity;
  const chars = rowText(words).length;
  const ending = words.at(-1)!.text;
  let cost = 10;
  // Where the cut falls: at a sentence, a clause, or a breath; never after a small word.
  if (!last) {
    if (endsSentence(ending)) cost += 0;
    else if (endsClause(ending)) cost += 5;
    else cost += WEAK_ENDINGS.has(bare(ending)) ? 45 : TERM_STARTS.has(bare(ending)) ? 80 : 24;
  }
  // A short sentence of its own, such as a concept's name, may stand alone; a short fragment flashes past.
  const wholeSentence = startsSentence && endsSentence(ending);
  if (chars < 14) cost += wholeSentence ? 6 : 26;
  else if (chars < 22) cost += wholeSentence ? 0 : 8;
  // A cue stays up a little past its last word; judge it by how long it is on screen.
  const shown = span + 0.45;
  if (shown < 1.2) cost += 12;
  if (shown < 1.6) cost += 10;
  // Faster than the eye reads comfortably.
  cost += Math.max(0, chars / shown - 18) * 3;
  const inner = words.slice(0, -1).filter((word) => endsSentence(word.text));
  // Two short sentences may share a cue, one to a row; a sentence broken across rows of a cue costs more.
  if (inner.length) cost += 4;
  // One sentence, then the start of the next, cut off: the reader holds a fragment.
  if (inner.length && !last && !endsSentence(ending)) cost += 30;
  // A longer sentence after the first is a turn of the argument: it lands as it is said, not before.
  for (const end of inner) {
    const after = words.slice(words.indexOf(end) + 1);
    const next = after.findIndex((word) => endsSentence(word.text));
    if (rowText(next < 0 ? after : after.slice(0, next + 1)).length >= 20) cost += 30;
  }
  // The tail of one sentence and the start of the next read as a jumble.
  if (inner.length && !startsSentence) cost += 25;
  if (rows.length === 2) {
    const [top, bottom] = rows;
    const tail = top.at(-1)!.text;
    if (inner.length && (inner.length > 1 || inner[0] !== top.at(-1))) cost += 25;
    if (!endsSentence(tail) && !endsClause(tail)) cost += WEAK_ENDINGS.has(bare(tail)) ? 45 : TERM_STARTS.has(bare(tail)) ? 80 : 8;
    cost += Math.abs(rowText(top).length - rowText(bottom).length) / 6;
  }
  return cost;
}

/** The line's words cut into cues at the cheapest places to read. */
function groupWords(words: readonly TimedWord[]): TimedWord[][] {
  const n = words.length;
  const best = new Array<number>(n + 1).fill(Infinity);
  const from = new Array<number>(n + 1).fill(-1);
  best[0] = 0;
  for (let j = 1; j <= n; j++) {
    for (let i = Math.max(0, j - 24); i < j; i++) {
      if (best[i] === Infinity) continue;
      const cost = best[i] + cueCost(words.slice(i, j), j === n, i === 0 || endsSentence(words[i - 1].text));
      if (cost < best[j]) { best[j] = cost; from[j] = i; }
    }
  }
  if (best[n] === Infinity) {
    // Too long or too slow to cut cleanly: fall back to filling each cue as far as it goes.
    const groups: TimedWord[][] = [];
    for (const word of words) {
      const current = groups.at(-1);
      if (current && wrapCaption([...current, word])) current.push(word);
      else groups.push([word]);
    }
    return groups;
  }
  const groups: TimedWord[][] = [];
  for (let j = n; j > 0; j = from[j]) groups.unshift(words.slice(from[j], j));
  return groups;
}

/**
 * The subtitles for some narrated lines, in film order. Timings come from the transcribed takes
 * where they exist and are estimated otherwise. Cues never overlap, never outlive their line,
 * and run on without a flicker when the voice runs on.
 */
export function captionCues(lines: readonly CaptionLine[], timings?: CaptionTimings | null): CaptionCue[] {
  const draft: { line: CaptionLine; words: TimedWord[] }[] = [];
  for (const line of lines) {
    const texts = line.speech.split(/\s+/).filter(Boolean);
    const aligned = timings?.[line.speech];
    const times = aligned && aligned.length === texts.length ? aligned : estimatedWordTimings(line);
    let emphasisFrom = -1;
    let emphasisTo = -1;
    if (line.card) {
      emphasisFrom = line.speech.indexOf(line.card);
      emphasisTo = emphasisFrom + line.card.length;
    }
    let offset = 0;
    // A word pair joined by an em dash may break after the dash, as a voice pauses there.
    const words = texts.flatMap((whole, index) => {
      const parts = whole.split(/(?<=—)(?=\S)/);
      const { start, end } = times[index];
      let done = 0;
      return parts.map((text, part) => {
        const at = line.speech.indexOf(text, offset);
        offset = at + text.length;
        const from = start + ((end - start) * done) / whole.length;
        done += text.length;
        const emphasis = emphasisFrom >= 0 && at >= emphasisFrom && at < emphasisTo;
        return { text, emphasis, glue: part > 0, start: from, end: start + ((end - start) * done) / whole.length };
      });
    });
    for (const group of groupWords(words)) draft.push({ line, words: group });
  }
  return draft.map(({ line, words }, index) => {
    const next = draft[index + 1];
    const first = words[0];
    const last = words.at(-1)!;
    const start = Math.max(line.start, first.start - 0.08);
    const nextStart = next ? Math.max(next.line.start, next.words[0].start - 0.08) : Infinity;
    // A cue lingers after its last word; when the voice runs straight on, the next replaces it without a gap.
    let end = nextStart - last.end < 0.75 ? nextStart - 0.04 : last.end + 0.5;
    // Long enough to be read, where the line allows it.
    end = Math.min(Math.max(end, start + 1.1), nextStart - 0.04, line.until);
    const rows = wrapCaption(words)!.map((row) => row.map(({ text, emphasis, glue }, index) => ({ text, emphasis, glue: glue && index > 0 })));
    return { line, start, end: Math.max(end, start + 0.2), rows };
  });
}

/** The index of the cue on screen at a film second, or -1. */
export function captionIndexAt(cues: readonly CaptionCue[], seconds: number): number {
  let low = 0;
  let high = cues.length - 1;
  while (low <= high) {
    const middle = (low + high) >> 1;
    if (cues[middle].start <= seconds) low = middle + 1;
    else high = middle - 1;
  }
  return high >= 0 && seconds < cues[high].end ? high : -1;
}

/** The cue on screen at a film second, if any. */
export function captionAt(cues: readonly CaptionCue[], seconds: number): CaptionCue | undefined {
  const index = captionIndexAt(cues, seconds);
  return index >= 0 ? cues[index] : undefined;
}

/** A cue's words as plain text, rows on separate lines, for a caption file. */
export const captionText = (cue: CaptionCue) => cue.rows.map((row) => rowText(row)).join("\n");
