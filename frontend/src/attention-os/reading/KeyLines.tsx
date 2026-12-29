import { Plus } from "lucide-react";
import { useId, useState, type ReactNode } from "react";

import { CLAIM_LEVELS } from "../reader/editorialGrammar";
import type { KeyLine, Piece } from "../reader/passages";
import { LineText } from "./LineText";
import { PassLineOn } from "./PassLineOn";
import { DotButton } from "../../shared/DotButton";

/**
 * The piece folded to the sentences its author marked, in the author's order, under the author's
 * headings. Each one opens the passage it came from, one at a time (doc 12). It is a way back into
 * the piece, not a summary of it: nothing here was chosen by anything but the author.
 */
export function KeyLines({ piece, renderPassage, onReadOn }: {
  piece: Piece;
  renderPassage: (line: KeyLine) => ReactNode;
  /** Return to the full text at this place in the manuscript. */
  onReadOn: (from: number) => void;
}) {
  const base = useId();
  const [open, setOpen] = useState<number | null>(null);
  return (
    <div className="key-lines" data-open={open !== null || undefined}>
      {piece.sections.filter((section) => section.lines.length > 0).map((section, at) => (
        <section key={`${section.id}-${at}`} aria-label={section.title || "Opening"}>
          {section.title && <h2 className="key-lines-heading">{[...section.above, section.title].join(" · ")}</h2>}
          <ul>
            {section.lines.map((line) => {
              const number = piece.lines.indexOf(line);
              const expanded = open === number;
              const level = CLAIM_LEVELS.find((candidate) => candidate.id === line.claimLevel)?.label;
              const words = <>{level && <span className="key-lines-level">{level}</span>}<span className="key-lines-words" data-line={number}><LineText source={line.source} /></span></>;
              if (line.held) return <li key={number}><p className="key-lines-line">{words}</p></li>;
              return (
                <li key={number} data-open={expanded || undefined}>
                  <button type="button" className="key-lines-line" aria-expanded={expanded} aria-controls={`${base}-${number}`} onClick={() => setOpen(expanded ? null : number)}>
                    {expanded ? <span className="key-lines-close">Close passage</span> : <>{words}<Plus aria-hidden="true" /></>}
                  </button>
                  <div id={`${base}-${number}`} className="key-lines-passage" hidden={!expanded}>
                    {expanded && <>{renderPassage(line)}<div className="key-lines-onward"><DotButton variant="quiet" onClick={() => onReadOn(line.from)} label="Read on from here" /><PassLineOn source={line.source} /></div></>}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
