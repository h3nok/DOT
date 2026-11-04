import { describe, expect, it } from "vitest";

import { DARK_TRAILER_LINES } from "./darkFilmRevision";
import { CAPTION_ROW, captionAt, captionCues, captionText, estimatedWordTimings, wrapCaption, type CaptionLine, type CaptionTimings } from "./filmCaptions";

const SPOKEN: CaptionLine[] = DARK_TRAILER_LINES.filter((typed) => typed.role === "line")
  .map(({ speech, start, until, card, cite }) => ({ speech, start, until, card, cite }));
const words = (text: string) => text.split(" ").map((word) => ({ text: word }));
const rows = (text: string) => wrapCaption(words(text))?.map((row) => row.map((word) => word.text).join(" "));

describe("the narrated film's subtitles", () => {
  it("keep every spoken word, in order, in one or two rows no wider than a broadcast row", () => {
    const cues = captionCues(SPOKEN);
    for (const cue of cues) {
      expect(cue.rows.length).toBeGreaterThanOrEqual(1);
      expect(cue.rows.length).toBeLessThanOrEqual(2);
      for (const row of cue.rows) expect(row.map((word, k) => (k && !word.glue ? " " : "") + word.text).join("").length).toBeLessThanOrEqual(CAPTION_ROW);
    }
    for (const line of SPOKEN) {
      // Rows and cues read back as the line, breaking at spaces or after an em dash.
      const said = cues.filter((cue) => cue.line === line).map(captionText).join("\n").replace(/—\n/g, "—").replace(/\n/g, " ");
      expect(said).toBe(line.speech);
    }
  });

  it("never overlap, never outlive their line, and stay up long enough to read", () => {
    const cues = captionCues(SPOKEN);
    cues.forEach((cue, index) => {
      expect(cue.end, captionText(cue)).toBeGreaterThan(cue.start);
      expect(cue.start).toBeGreaterThanOrEqual(cue.line.start);
      expect(cue.end).toBeLessThanOrEqual(cue.line.until + 1e-9);
      if (index) expect(cue.start, captionText(cue)).toBeGreaterThanOrEqual(cues[index - 1].end);
      expect(cue.end - cue.start, captionText(cue)).toBeGreaterThanOrEqual(1);
    });
  });

  it("follow the voice's own word timings when the takes have been transcribed", () => {
    const line: CaptionLine = { speech: "Coherence is not certainty. You can be very certain and very wrong.", start: 10, until: 20 };
    const timings: CaptionTimings = { [line.speech]: line.speech.split(" ").map((_, k) => ({ start: 10.3 + k * 0.3 + (k > 3 ? 0.6 : 0), end: 10.55 + k * 0.3 + (k > 3 ? 0.6 : 0) })) };
    const cues = captionCues([line], timings);
    expect(cues.map(captionText)).toEqual(["Coherence is not certainty.", "You can be very certain and very wrong."]);
    expect(cues[0].start).toBeCloseTo(10.22, 5);
    // The second sentence appears as it is said, not before.
    expect(cues[1].start).toBeCloseTo(12.02, 5);
    expect(captionAt(cues, 11)).toBe(cues[0]);
    expect(captionAt(cues, 12.5)).toBe(cues[1]);
    expect(captionAt(cues, 19.9)).toBeUndefined();
  });

  it("break rows at sentences and clauses, and never after a small word", () => {
    expect(rows("You may recognize the condition before you recognize the system.")).toEqual(["You may recognize the condition", "before you recognize the system."]);
    expect(rows("the pain continues, and so does the lack of fulfillment.")).toEqual(["the pain continues,", "and so does the lack of fulfillment."]);
    for (const cue of captionCues(SPOKEN)) {
      if (cue.rows.length < 2) continue;
      expect(["a", "an", "the", "of", "to", "and", "i"], captionText(cue)).not.toContain(cue.rows[0].at(-1)!.text.toLowerCase());
    }
  });

  it("set the line's pull-quote phrase in emphasis", () => {
    const cues = captionCues(SPOKEN.filter((line) => line.card === "We call exhaustion adulthood"));
    expect(cues[0].rows.flat().filter((word) => word.emphasis).map((word) => word.text)).toEqual(["We", "call", "exhaustion", "adulthood,"]);
    expect(cues.flatMap((cue) => cue.rows.flat()).filter((word) => word.text === "anxiety")[0].emphasis).toBe(false);
  });

  it("estimate a natural pace when no transcription exists, pausing at sentence ends", () => {
    const timings = estimatedWordTimings({ speech: "Something is happening. You are here.", start: 4 });
    expect(timings[0].start).toBeCloseTo(4.15, 5);
    expect(timings[3].start - timings[2].end).toBeGreaterThan(0.3);
    timings.slice(1).forEach((timing, index) => expect(timing.start).toBeGreaterThanOrEqual(timings[index].end));
  });
});
