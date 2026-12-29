import { Check, ImageDown, Link2, Quote, Share2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { useLocation } from "react-router-dom";

import { openEnclosingDepth } from "../reader/openEnclosingDepth";
import { findPassage, isPassageHash, passageFrom, type Passage } from "./passage";
import { downloadQuoteCard } from "./quoteCard";
import { copyText, prefersDeviceSheet, quotation, shareFromDevice, useSharedPiece } from "./shared";
import "./share.css";

const MARK = "shared-passage";
/** Long enough that a selection still being drawn is left alone. */
const SETTLED = 220;

/** Draw the passage without touching the text the Reader owns. Older browsers simply arrive at it. */
function mark(range: Range | null) {
  if (typeof CSS === "undefined" || !("highlights" in CSS)) return;
  if (range) CSS.highlights.set(MARK, new Highlight(range));
  else CSS.highlights.delete(MARK);
}

function arriveAt(range: Range) {
  const start = range.startContainer.parentElement;
  if (!start) return;
  // A folded piece opens the way it does for a search inside it.
  start.closest("[hidden]")?.dispatchEvent(new Event("beforematch"));
  openEnclosingDepth(start);
  const box = typeof range.getBoundingClientRect === "function" ? range.getBoundingClientRect() : start.getBoundingClientRect();
  window.scrollTo({ top: window.scrollY + box.top - window.innerHeight * 0.28, behavior: "auto" });
}

/** The keyboard and a screen reader begin where the link points. */
function focusAt(range: Range) {
  const block = range.startContainer.parentElement?.closest<HTMLElement>("p, li, h1, h2, h3, h4, blockquote, td, figcaption, div");
  if (!block || block.hasAttribute("tabindex")) return;
  block.tabIndex = -1;
  block.addEventListener("blur", () => block.removeAttribute("tabindex"), { once: true });
  block.focus({ preventScroll: true });
}

/**
 * The text of a piece whose passages can be passed on. Selecting words offers a link to exactly
 * those words; opening such a link arrives at them, marked. The offer waits for the reader to
 * finish selecting and leaves with the selection (L1, L4).
 */
export function PassageSharing({ children }: { children: ReactNode }) {
  const piece = useSharedPiece();
  const { hash } = useLocation();
  const root = useRef<HTMLDivElement>(null);
  const [moved, setMoved] = useState(false);

  useEffect(() => {
    if (!isPassageHash(hash) || !root.current) { setMoved(false); return; }
    const range = findPassage(root.current, hash);
    setMoved(!range);
    if (!range) return;
    mark(range);
    arriveAt(range);
    focusAt(range);
    // Type and pictures above the passage can still settle; align once more, unless the reader has moved.
    let left = false;
    const leave = () => { left = true; };
    const again = () => { if (!left) arriveAt(range); };
    const events = ["wheel", "touchstart", "keydown", "pointerdown"] as const;
    events.forEach((name) => window.addEventListener(name, leave, { once: true, passive: true }));
    void document.fonts?.ready.then(again);
    const settle = window.setTimeout(again, 500);
    return () => {
      left = true;
      window.clearTimeout(settle);
      events.forEach((name) => window.removeEventListener(name, leave));
      mark(null);
    };
  }, [hash]);

  return (
    <div ref={root} className="passage-sharing">
      {moved && <p role="status" className="passage-moved">The passage this link points to has since changed. This is the whole piece.</p>}
      {children}
      {piece && <PassageOffer root={root} />}
    </div>
  );
}

function PassageOffer({ root }: { root: { current: HTMLDivElement | null } }) {
  const piece = useSharedPiece()!;
  const [passage, setPassage] = useState<(Passage & { at: CSSProperties }) | null>(null);
  const [done, setDone] = useState<"" | "link" | "quote" | "card" | "refused">("");

  const look = useCallback(() => {
    const selection = window.getSelection();
    const node = root.current;
    const range = selection?.rangeCount ? selection.getRangeAt(0) : null;
    const found = node && range && !range.collapsed && node.contains(range.commonAncestorContainer) ? passageFrom(node, range) : null;
    setDone("");
    if (!node || !found) { setPassage(null); return; }
    const around = node.getBoundingClientRect();
    const box = typeof range!.getBoundingClientRect === "function" ? range!.getBoundingClientRect() : around;
    // Below the words, where a phone's own menu is not.
    setPassage({ ...found, at: { insetBlockStart: box.bottom - around.top + 12, "--passage-at": `${box.left + box.width / 2 - around.left}px` } as CSSProperties });
  }, [root]);

  useEffect(() => {
    let timer = 0;
    let drawing = false;
    const settle = () => { window.clearTimeout(timer); if (!drawing) timer = window.setTimeout(look, SETTLED); };
    const down = (event: PointerEvent) => { drawing = !(event.target as Element | null)?.closest?.(".passage-offer"); };
    const up = () => { drawing = false; settle(); };
    const away = (event: KeyboardEvent) => { if (event.key === "Escape") { window.clearTimeout(timer); setPassage(null); } };
    document.addEventListener("selectionchange", settle);
    document.addEventListener("pointerdown", down);
    document.addEventListener("pointerup", up);
    document.addEventListener("pointercancel", up);
    document.addEventListener("keydown", away);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("selectionchange", settle);
      document.removeEventListener("pointerdown", down);
      document.removeEventListener("pointerup", up);
      document.removeEventListener("pointercancel", up);
      document.removeEventListener("keydown", away);
    };
  }, [look]);

  if (!passage) return null;
  const url = piece.url.replace(/#.*$/, "") + passage.hash;
  const copy = async (kind: "link" | "quote", text: string) => setDone((await copyText(text)) ? kind : "refused");
  const saveCard = async () => setDone((await downloadQuoteCard(passage.quote, piece, url)) ? "card" : "refused");
  return (
    // Pressing a button here must not clear the words it is about.
    <div className="passage-offer" role="group" aria-label="Share the selected passage" style={passage.at} data-not-passage onMouseDown={(event) => event.preventDefault()}>
      <button type="button" onClick={() => void copy("link", url)}>{done === "link" ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}{done === "link" ? "Copied" : "Copy link"}</button>
      <button type="button" onClick={() => void copy("quote", quotation(passage.quote, piece, url))}>{done === "quote" ? <Check aria-hidden="true" /> : <Quote aria-hidden="true" />}{done === "quote" ? "Copied" : "Copy quote"}</button>
      <button type="button" onClick={() => void saveCard()}>{done === "card" ? <Check aria-hidden="true" /> : <ImageDown aria-hidden="true" />}{done === "card" ? "Saved" : "Quote card"}</button>
      {prefersDeviceSheet() && <button type="button" onClick={() => void shareFromDevice({ title: piece.title, text: `“${passage.quote}”`, url })}><Share2 aria-hidden="true" />Share</button>}
      <span role="status" className={done === "refused" ? "passage-refused" : "sr-only"}>
        {done === "link" ? "Link to this passage copied." : done === "quote" ? "Quotation copied with its source." : done === "card" ? "Quote card image downloaded." : done === "refused" ? "Copying was not allowed." : ""}
      </span>
    </div>
  );
}
