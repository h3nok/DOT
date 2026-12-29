import { Maximize2 } from "lucide-react";
import { lazy, Suspense, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from "react";

import { BookMarkdown } from "../reader/BookMarkdown";
import { readPiece } from "../reader/passages";
import { KeyLines } from "./KeyLines";
import type { ThoughtPlace } from "./OneThought";
import { Recall, type RecallMemory } from "./Recall";
import { gatherLines, holdsStill, linePlaces, motionTime, readFrom } from "./readingPlace";
import "./reading.css";
import { DotButton } from "../../shared/DotButton";

const OneThought = lazy(() => import("./OneThought"));

type View = "full" | "lines";
/** Fewer lines than this do not carry a piece on their own. */
const ENOUGH_LINES = 3;
const ENOUGH_PASSAGES = 6;

/**
 * One piece, read the way the reader chooses: the full text, the author's key lines, or one
 * thought at a time. The full text is always where a reader arrives and stays in the page
 * when folded, so a search or a link still finds it. The choice belongs to this visit; it is not
 * stored, counted or put in the address (L5, L9, ADR-0065).
 */
export function ReadingViews(props: ReadingViewsProps) {
  // Another text is another piece: a place or a view kept from the last one would point at nothing.
  return <Views key={props.content} {...props} />;
}

type ReadingViewsProps = { title: string; content: string } & Pick<ComponentProps<typeof BookMarkdown>, "concepts" | "images" | "restrictImages">;

function Views({ title, content, concepts, images, restrictImages }: ReadingViewsProps) {
  const piece = useMemo(() => readPiece(content), [content]);
  const thoughts = useMemo(() => piece.sections.filter((section) => section.passages.length > 0), [piece]);
  const [view, setView] = useState<View>("full");
  /** The rest of the page draining away, just before the marked lines gather. */
  const [draining, setDraining] = useState(false);
  const [thinking, setThinking] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const article = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLButtonElement>(null);
  const place = useRef<ThoughtPlace>({ section: 0, passage: 0 });
  const memory = useRef<RecallMemory>({ words: "", shown: false });
  const before = useRef<ReadonlyMap<number, number> | null>(null);
  const goTo = useRef<number | null>(null);
  const name = useId();

  const hasLines = piece.lines.length >= ENOUGH_LINES;
  const hasThoughts = piece.passages.length >= ENOUGH_PASSAGES;
  const folded = hasLines && view === "lines";

  const slice = useCallback((source: string) => (
    <BookMarkdown content={source} variant="post" images={images} restrictImages={restrictImages} />
  ), [images, restrictImages]);

  const fold = useCallback(() => {
    // Each sentence is found by its first mark; one sentence can hold several.
    const marks = [...(article.current?.querySelectorAll(".key-line") ?? [])];
    let next = 0;
    before.current = linePlaces(piece.lines.map((line) => { const first = marks[next]; next += line.marks; return first; }));
    setDraining(false);
    setView("lines");
  }, [piece.lines]);
  useEffect(() => {
    if (!draining) return;
    const wait = window.setTimeout(fold, motionTime("--motion-base"));
    return () => window.clearTimeout(wait);
  }, [draining, fold]);

  const unfold = useCallback((from: number | null) => {
    goTo.current = from;
    setDraining(false);
    setView("full");
  }, []);

  useLayoutEffect(() => {
    const node = article.current;
    if (!node) return;
    // `until-found` keeps the folded text searchable; a browser without it simply hides the text.
    if (folded) node.setAttribute("hidden", "until-found");
    else node.removeAttribute("hidden");
    if (folded && before.current) gatherLines([...(root.current?.querySelectorAll<HTMLElement>("[data-line]") ?? [])], before.current);
    before.current = null;
    if (!folded && goTo.current !== null) readFrom(node, goTo.current);
    goTo.current = null;
  }, [folded]);

  // Find-in-page, a heading's link or a claim's link inside the folded text opens it.
  useEffect(() => {
    const node = article.current;
    if (!node || !folded) return;
    const show = () => unfold(null);
    const fromHash = () => {
      const target = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
      if (!target || !node.contains(target)) return;
      unfold(null);
      requestAnimationFrame(() => target.scrollIntoView({ block: "start" }));
    };
    node.addEventListener("beforematch", show);
    window.addEventListener("hashchange", fromHash);
    return () => {
      node.removeEventListener("beforematch", show);
      window.removeEventListener("hashchange", fromHash);
    };
  }, [folded, unfold]);

  const readAgain = useCallback((from: number) => { if (article.current) readFrom(article.current, from); }, []);
  /** After One thought closes, wait for the browser to settle its history before moving the page. */
  const returnTo = useCallback((from: number | null) => {
    setThinking(false);
    unfold(null);
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (from !== null && article.current) readFrom(article.current, from);
      else opener.current?.focus({ preventScroll: true });
    }));
  }, [unfold]);
  const jump = useRef<number | null>(null);
  /** A link chosen in One thought is followed from the page itself, so Back returns to the piece once. */
  const follow = useCallback((href: string) => {
    setThinking(false);
    unfold(null);
    requestAnimationFrame(() => requestAnimationFrame(() => window.location.assign(href)));
  }, [unfold]);

  const recall = useMemo(() => hasLines && !thinking ? <Recall lines={piece.lines} memory={memory} onLine={readAgain} /> : null, [hasLines, thinking, piece.lines, readAgain]);
  /** Where the reading ends: at the references, or at the notes the page sets after the last sentence. */
  const ending = piece.apparatus ?? (piece.notes ? "footnotes" : undefined);
  const beforeHeading = useMemo(() => (ending && recall ? { [ending]: recall } : undefined), [ending, recall]);
  const text = useMemo(() => (
    <BookMarkdown content={content} variant="post" places concepts={concepts} images={images} restrictImages={restrictImages} beforeHeading={beforeHeading} />
  ), [content, concepts, images, restrictImages, beforeHeading]);

  return (
    <div ref={root} className="reading-views">
      {(hasLines || hasThoughts) && (
        <div className="reading-choice" role="group" aria-label="How to read this piece">
          {hasLines && (
            <fieldset className="reading-fold">
              <legend className="sr-only">Show</legend>
              <label><input type="radio" name={name} checked={!folded && !draining} onChange={() => unfold(null)} /><span>Full text</span></label>
              <label><input type="radio" name={name} checked={folded || draining} onChange={() => (holdsStill() ? fold() : setDraining(true))} /><span>Key lines</span></label>
            </fieldset>
          )}
          {hasThoughts && <DotButton variant="quiet" ref={opener} onClick={() => setThinking(true)} label="One thought at a time" icon={<Maximize2 />} />}
        </div>
      )}
      {folded && <KeyLines piece={piece} renderPassage={(line) => slice(line.passage)} onReadOn={unfold} />}
      <div ref={article} className="reading-article" data-draining={draining || undefined}>
        {text}
        {!ending && recall}
      </div>
      {thinking && (
        <Suspense fallback={null}>
          <OneThought
            title={title}
            sections={thoughts}
            startAt={place.current}
            container={root.current?.closest<HTMLElement>(".amm-shell, .amm-flame-scope") ?? document.body}
            onClose={(reached, moved) => {
              const section = thoughts[reached.section];
              const ended = !section.passages[reached.passage] && reached.section === thoughts.length - 1;
              place.current = ended ? { section: 0, passage: 0 } : reached;
              const from = jump.current ?? (moved ? (section.passages[reached.passage] ?? section.passages[section.passages.length - 1]).from : null);
              jump.current = null;
              returnTo(from);
            }}
            onFollow={follow}
            renderPassage={(passage) => slice(passage.source)}
            ending={hasLines ? <Recall lines={piece.lines} memory={memory} onLine={(from) => { jump.current = from; window.history.back(); }} /> : undefined}
          />
        </Suspense>
      )}
    </div>
  );
}

export default ReadingViews;
