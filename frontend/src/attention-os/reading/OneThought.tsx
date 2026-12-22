import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode, type TouchEvent } from "react";

import { CLAIM_LEVELS } from "../reader/editorialGrammar";
import type { Passage, PieceSection } from "../reader/passages";

export interface ThoughtPlace { section: number; passage: number }

const SWIPE = 56;
/** The phone keeps the screen's edges for its own gestures. */
const EDGE = 24;
const typing = (target: EventTarget | null) => target instanceof HTMLElement && (target.isContentEditable || /^(?:INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
/** A wide table or a long line of code moves sideways itself; that is not a turn to the next passage. */
const scrollsSideways = (target: EventTarget | null, page: Element | null) => {
  for (let node = target instanceof Element ? target : null; node && node !== page; node = node.parentElement) {
    if (node.scrollWidth > node.clientWidth && /auto|scroll/.test(getComputedStyle(node).overflowX)) return true;
  }
  return false;
};
/** The second half of a double click belongs to Close, not to whatever stood under it. */
const SETTLE = 400;
function settleClicks() {
  const hold = (event: Event) => {
    if ((event as unknown as MouseEvent).detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
  };
  const settled = new AbortController();
  window.addEventListener("click", hold, { capture: true, signal: settled.signal });
  window.setTimeout(() => settled.abort(), SETTLE);
}
const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;

/**
 * One thought at a time (P1): one section of the piece, one passage to a screen, with nothing else
 * in view. Only the reader moves it, by button, key or swipe; there is no timer and nothing plays
 * on (L2). Every section ends at a real stop, and the last one says that is the whole piece.
 */
export function OneThought({ title, sections, startAt, container, onClose, onFollow, renderPassage, ending }: {
  title: string;
  sections: readonly PieceSection[];
  startAt: ThoughtPlace;
  container: HTMLElement | null;
  /** Called with the place reached, and whether the reader moved at all. */
  onClose: (place: ThoughtPlace, moved: boolean) => void;
  /** Called with a link's address once this view has left the browser's history. */
  onFollow: (href: string) => void;
  renderPassage: (passage: Passage) => ReactNode;
  ending?: ReactNode;
}) {
  const [at, setAt] = useState(startAt);
  const page = useRef<HTMLDivElement>(null);
  const words = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  const stop = useRef<HTMLHeadingElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const latest = useRef(at);
  const entered = useRef(false);
  const moved = useRef(false);
  const section = sections[at.section];
  const passage = section.passages[at.passage] as Passage | undefined;
  const following = sections[at.section + 1] as PieceSection | undefined;

  const go = useCallback((next: ThoughtPlace) => { moved.current = true; latest.current = next; setAt(next); }, []);
  const forward = () => {
    if (passage) go({ ...at, passage: at.passage + 1 });
    else if (following) go({ section: at.section + 1, passage: 0 });
  };
  const back = () => {
    if (at.passage > 0) go({ ...at, passage: at.passage - 1 });
    else if (at.section > 0) go({ section: at.section - 1, passage: sections[at.section - 1].passages.length - 1 });
  };
  const atStart = at.section === 0 && at.passage === 0;
  const atEnd = !passage && !following;

  // Opening adds one step to the browser's history, so a phone's Back closes this and stays on the piece.
  const chosen = useRef<string | null>(null);
  const leave = () => (chosen.current ? onFollow(chosen.current) : onClose(latest.current, moved.current));
  const finish = useRef(leave);
  useEffect(() => { finish.current = leave; });
  useEffect(() => {
    if (!entered.current) { window.history.pushState(window.history.state, "", window.location.href); entered.current = true; }
    const onPop = () => { entered.current = false; finish.current(); };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);
  const close = () => { if (entered.current) window.history.back(); else leave(); };
  const onClick = (event: MouseEvent) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
    if (!link || event.defaultPrevented || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || (link.target && link.target !== "_self")) return;
    event.preventDefault();
    chosen.current = link.href;
    close();
  };

  /** Whether the text goes on below the screen; the steps then show an edge. */
  const measure = useCallback(() => {
    const view = page.current;
    if (view) setMore(view.scrollHeight - view.clientHeight - view.scrollTop > 4);
  }, []);
  useEffect(() => {
    page.current?.scrollTo?.({ top: 0 });
    // “Continue” leaves with the screen it was on; the keyboard goes to the words that replaced it.
    if (stop.current) stop.current.focus({ preventScroll: true });
    else if (document.activeElement === document.body) words.current?.focus({ preventScroll: true });
    measure();
  }, [at, measure]);
  useEffect(() => {
    if (typeof ResizeObserver !== "function" || !page.current || !words.current) return;
    const observer = new ResizeObserver(measure);
    observer.observe(page.current);
    observer.observe(words.current);
    return () => observer.disconnect();
  }, [measure]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (typing(event.target) || event.metaKey || event.ctrlKey || event.altKey) return;
    const view = page.current;
    const onButton = event.target instanceof HTMLElement && event.target.closest("button, a, summary") !== null;
    /** Text taller than the screen scrolls first; the same key moves on when there is no more of it. */
    const read = (way: 1 | -1, step: number) => {
      const room = view ? (way > 0 ? view.scrollHeight - view.clientHeight - view.scrollTop : view.scrollTop) : 0;
      if (room > 4) view!.scrollBy({ top: way * step });
      else if (way > 0) forward();
      else back();
    };
    const screen = (view?.clientHeight ?? 0) * 0.85;
    if (/^Arrow(?:Left|Right)$/.test(event.key) && scrollsSideways(event.target, view)) return;
    if (event.key === "ArrowRight") forward();
    else if (event.key === "ArrowLeft") back();
    else if (event.key === "ArrowDown") read(1, 72);
    else if (event.key === "ArrowUp") read(-1, 72);
    else if (event.key === "PageDown" || (event.key === " " && !event.shiftKey && !onButton)) read(1, screen);
    else if (event.key === "PageUp" || (event.key === " " && event.shiftKey && !onButton)) read(-1, screen);
    else return;
    event.preventDefault();
  };
  const onTouchStart = (event: TouchEvent) => {
    const { clientX: x, clientY: y } = event.touches[0];
    touch.current = event.touches.length === 1 && !zoomed() && !scrollsSideways(event.target, page.current) && x > EDGE && x < window.innerWidth - EDGE ? { x, y } : null;
  };
  const onTouchEnd = (event: TouchEvent) => {
    const from = touch.current;
    touch.current = null;
    if (!from || zoomed() || typing(event.target) || window.getSelection()?.toString()) return;
    const x = event.changedTouches[0].clientX - from.x;
    const y = event.changedTouches[0].clientY - from.y;
    if (Math.abs(x) > SWIPE && Math.abs(x) > Math.abs(y) * 1.6) (x < 0 ? forward : back)();
  };

  const level = CLAIM_LEVELS.find((candidate) => candidate.id === passage?.claimLevel)?.label;
  const count = section.passages.length;
  return (
    <Dialog.Root open onOpenChange={(open) => { if (!open) close(); }}>
      <Dialog.Portal container={container}>
        <Dialog.Overlay className="one-thought-ground" />
        <Dialog.Content
          className="one-thought"
          data-book-focus="true"
          aria-describedby={undefined}
          onClick={onClick}
          onKeyDown={onKeyDown}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
          onOpenAutoFocus={(event) => { event.preventDefault(); words.current?.focus({ preventScroll: true }); }}
          onCloseAutoFocus={(event) => event.preventDefault()}
        >
          <header className="one-thought-top">
            <p className="one-thought-section">{section.title || title}</p>
            <Dialog.Title className="sr-only">{title}, one thought at a time</Dialog.Title>
            <Dialog.Close asChild><button type="button" className="one-thought-button" onClick={settleClicks}><span>Close</span><X aria-hidden="true" /></button></Dialog.Close>
          </header>
          <div ref={page} className="one-thought-page" tabIndex={0} role="group" aria-label="Passage" onScroll={measure}>
            <div ref={words} className="one-thought-words book-surface" tabIndex={-1}>
            {/* One region that stays while its words change, so a screen reader hears each passage arrive. */}
            <div aria-live={passage ? "polite" : "off"} aria-atomic="true">
            {passage
              ? <div key={`${at.section}-${at.passage}`} className="one-thought-passage" data-kind={passage.kind}>
                  {passage.before && <p className="one-thought-before" aria-hidden="true">{passage.before}</p>}
                  <span className="sr-only">Passage {at.passage + 1} of {count}.</span>
                  {at.passage === 0 && section.title && <>
                    {section.above.length > 0 && <p className="one-thought-above">{section.above.join(" · ")}</p>}
                    <h2 className="one-thought-heading">{section.title}</h2>
                  </>}
                  {level && <p className="key-lines-level">{level}</p>}
                  {renderPassage(passage)}
                </div>
              : <div key={`${at.section}-end`} className="one-thought-passage one-thought-end">
                  <h2 ref={stop} tabIndex={-1} className="one-thought-heading">{following ? (section.title ? `End of “${section.title}”` : "End of the opening") : "That is the whole piece."}</h2>
                  {!following && ending}
                  <div className="one-thought-ways">
                    {following && <button type="button" className="reading-action" onClick={forward}>Continue to “{following.title}”</button>}
                    <button type="button" className={following ? "reading-link" : "reading-action"} onClick={() => { settleClicks(); close(); }}>Return to the page</button>
                  </div>
                </div>}
            </div>
            </div>
          </div>
          <footer className="one-thought-steps" data-more={more || undefined}>
            <button type="button" className="one-thought-button" aria-disabled={atStart || undefined} onClick={back}><ArrowLeft aria-hidden="true" /><span>Back</span></button>
            <p>{passage ? `${at.passage + 1} of ${count}` : "End"}</p>
            <button type="button" className="one-thought-button" aria-disabled={atEnd || undefined} onClick={forward}><span>Next</span><ArrowRight aria-hidden="true" /></button>
          </footer>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export default OneThought;
