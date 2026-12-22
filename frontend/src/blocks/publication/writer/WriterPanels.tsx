import { useDeferredValue, useMemo, useState } from "react";

import { keyLineRanges } from "../../../attention-os/reader/keyLines";
import { readPiece } from "../../../attention-os/reader/passages";
import { LineText } from "../../../attention-os/reading";
import { diffManuscript } from "./manuscriptDiff";
import { LENS_LABELS, readProse, type LensKind } from "./proseLens";

const MAX_FINDINGS = 150;

export function LensPanel({ value, onSelect }: { value: string; onSelect: (start: number, end: number) => void }) {
  const text = useDeferredValue(value);
  const findings = useMemo(() => readProse(text), [text]);
  const [kind, setKind] = useState<LensKind | "all">("all");
  const counts = useMemo(() => {
    const totals = new Map<LensKind, number>();
    findings.forEach(item => totals.set(item.kind, (totals.get(item.kind) ?? 0) + 1));
    return totals;
  }, [findings]);
  const shown = findings.filter(item => kind === "all" || item.kind === kind);

  return <section className="writer-panel" aria-label="Line-editing lens">
    <p className="writer-panel-note">Places worth a second reading. Nothing here changes your words.</p>
    {!findings.length ? <p className="writer-panel-empty">Nothing to point at in this text.</p> : <>
      <div className="writer-lens-kinds" role="group" aria-label="Show">
        <button type="button" aria-pressed={kind === "all"} onClick={() => setKind("all")}>All</button>
        {[...counts].map(([item, count]) => <button type="button" key={item} aria-pressed={kind === item} onClick={() => setKind(item)}>{LENS_LABELS[item]} · {count}</button>)}
      </div>
      <ol className="writer-lens-list">
        {shown.slice(0, MAX_FINDINGS).map(item => <li key={`${item.kind}-${item.start}`}>
          <button type="button" onClick={() => onSelect(item.start, item.end)}>
            <strong>{LENS_LABELS[item.kind]}</strong><span className="writer-lens-excerpt">{item.excerpt}</span><span>{item.note}</span>
          </button>
        </li>)}
      </ol>
      {shown.length > MAX_FINDINGS && <p className="writer-panel-note">Showing the first {MAX_FINDINGS}. Revise these, and the lens will move on.</p>}
    </>}
  </section>;
}

/** An editor's rule of thumb: past one word in ten, or twice in a paragraph, marks stop setting anything apart. */
const MARKED_SHARE = 0.1;
const wordCount = (text: string) => text.match(/[\p{L}\p{N}][\p{L}\p{N}’'-]*/gu)?.length ?? 0;

/** The author's marked sentences in order, exactly as a reader sees them in Key lines. */
export function KeyLinesPanel({ value, onSelect }: { value: string; onSelect: (start: number, end: number) => void }) {
  const text = useDeferredValue(value);
  const piece = useMemo(() => readPiece(text), [text]);
  const heavy = useMemo(() => {
    const marked = keyLineRanges(text).reduce((total, line) => total + wordCount(line.text), 0);
    const passages = piece.lines.flatMap((line) => Array<number>(line.marks).fill(line.from));
    return marked > wordCount(text) * MARKED_SHARE || new Set(passages).size < passages.length;
  }, [piece, text]);
  return <section className="writer-panel" aria-label="Key lines">
    {!piece.lines.length
      ? <p className="writer-panel-empty">No key lines yet. Select the words a reader should keep, or put the cursor in a sentence, and choose Key line.</p>
      : <>
        <p className="writer-panel-note">Read these on their own. Do they carry the argument?{heavy && " Marks stand out most when they are few: one to a paragraph is a good rule."}</p>
        {piece.sections.filter(section => section.lines.length > 0).map((section, index) => <div key={`${section.id}-${index}`} className="writer-key-lines">
          {section.title && <h3>{section.title}</h3>}
          <ol>{section.lines.map(line => <li key={line.at.from}><button type="button" onClick={() => onSelect(line.at.from, line.at.to)}><LineText source={line.source} /></button></li>)}</ol>
        </div>)}
      </>}
  </section>;
}

export function ChangesPanel({ saved, current }: { saved: string; current: string }) {
  const text = useDeferredValue(current);
  const changes = useMemo(() => diffManuscript(saved, text), [saved, text]);
  return <section className="writer-panel" aria-label="Changes since the last save">
    {!changes.length ? <p className="writer-panel-empty">No changes since the last save.</p> : <ol className="writer-changes">
      {changes.map((change, index) => <li key={index} data-kind={change.kind}>
        {change.kind === "changed"
          ? <p>{change.parts.map((part, at) => part.kind === "same" ? <span key={at}>{part.text}</span> : part.kind === "added" ? <ins key={at}>{part.text}</ins> : <del key={at}>{part.text}</del>)}</p>
          : <p>{change.kind === "added" ? <ins>{change.text}</ins> : <del>{change.text}</del>}</p>}
      </li>)}
    </ol>}
  </section>;
}
