import { useEffect, useId, useRef, useState, type RefObject } from "react";

import { CLAIM_LEVELS } from "../reader/editorialGrammar";
import type { KeyLine } from "../reader/passages";
import { LineText } from "./LineText";
import { DotButton } from "../../shared/DotButton";

export interface RecallMemory { words: string; shown: boolean }

/**
 * After the last sentence, the reader may say what stayed with them before looking back, then set
 * the author's marked lines beside it. Trying to remember first is what helps it last, and seeing
 * the lines afterwards is what makes a gap useful. It is optional, it is never compared or scored
 * (L5), and the words live only in this open page: they are not saved and not sent (L9).
 */
export function Recall({ lines, memory, onLine }: {
  lines: readonly KeyLine[];
  /** Keeps the words while the page and the One thought view take turns showing them. */
  memory: RefObject<RecallMemory>;
  /** Take the reader back to where a line stands in the piece. */
  onLine: (from: number) => void;
}) {
  const id = useId();
  const [words, setWords] = useState(memory.current.words);
  const [shown, setShown] = useState(memory.current.shown);
  const asked = useRef(false);
  const lead = useRef<HTMLParagraphElement>(null);
  // The button is gone once it has done its work, so the keyboard moves to what it opened.
  useEffect(() => { if (shown && asked.current) lead.current?.focus({ preventScroll: true }); }, [shown]);
  return (
    <section className="recall" aria-labelledby={`${id}-title`} data-shown={shown || undefined}>
      <h2 id={`${id}-title`} className="recall-title">What stayed with you?</h2>
      <div className="recall-sides">
        <div className="recall-side">
          <label htmlFor={`${id}-words`} className="recall-note">Say it in your own words before you look back; trying to remember helps it last. This isn’t saved or sent.</label>
          <textarea id={`${id}-words`} rows={4} value={words} onChange={(event) => { memory.current.words = event.target.value; setWords(event.target.value); }} />
        </div>
        <div className="recall-side" aria-live="polite">
          {shown
            ? <><p ref={lead} tabIndex={-1} className="recall-note">The lines the author marked. Choose one to read it again in its place.</p>
                <ul className="recall-lines">{lines.map((line, index) => {
                  const level = CLAIM_LEVELS.find((candidate) => candidate.id === line.claimLevel)?.label;
                  return <li key={index}><button type="button" className="recall-line" onClick={() => onLine(line.from)}>{level && <span className="key-lines-level">{level}</span>}<LineText source={line.source} /></button></li>;
                })}</ul></>
            : <DotButton variant="secondary" onClick={() => { asked.current = true; memory.current.shown = true; setShown(true); }} label="Show the key lines" />}
        </div>
      </div>
    </section>
  );
}
