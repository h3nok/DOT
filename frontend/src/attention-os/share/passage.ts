/*
 * A link to one passage of a piece. The address names the passage by its own first and last
 * words, so it survives edits elsewhere in the text and needs no ids, no server and no record of
 * what was shared: the part after # never leaves the reader's browser (L9).
 *
 *   #passage-how-could-a-stranger-describe..and-still-be-right
 */

const PREFIX = "passage-";
const BETWEEN = "..";
const NTH = "~";
/** A shorter passage is named whole. */
const WHOLE = 10;
const LEAST_EDGE = 5;
const MOST_EDGE = 14;

/** Controls, hidden labels and typeset mathematics are not words of the piece. */
const NOT_TEXT = "button, input, textarea, select, svg, script, style, .sr-only, .katex, [data-not-passage]";
const BLOCK = "p, li, h1, h2, h3, h4, h5, h6, blockquote, td, th, figcaption, dt, dd, pre, summary, div, section";
const WORD = /[\p{L}\p{N}\p{M}]+(?:['’][\p{L}\p{N}\p{M}]+)*/gu;

interface Chunk { node: Text; start: number }
interface Word { text: string; start: number; end: number }
export interface ReadText { chunks: Chunk[]; words: Word[] }

const plain = (word: string) => word.normalize("NFKD").replace(/[\p{M}'’]/gu, "").toLowerCase();

export const plainWords = (text: string): string[] => (text.match(WORD) ?? []).map(plain);

/** The words a reader sees, in order, each with its place in the page. */
export function readText(root: Element): ReadText {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (node) => (node.parentElement?.closest(NOT_TEXT) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const chunks: Chunk[] = [];
  let text = "";
  let block: Element | null | undefined;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const here = node.parentElement?.closest(BLOCK) ?? null;
    // Two blocks never run into one word.
    if (block !== undefined && here !== block) text += "\n";
    block = here;
    chunks.push({ node, start: text.length });
    text += node.data;
  }
  const words = [...text.matchAll(WORD)].map((match) => ({ text: plain(match[0]), start: match.index, end: match.index + match[0].length }));
  return { chunks, words };
}

const startsAt = (words: readonly Word[], sequence: readonly string[], at: number) =>
  sequence.length > 0 && at + sequence.length <= words.length && sequence.every((word, index) => words[at + index].text === word);

interface Key { head: string[]; tail: string[]; nth: number }

function readKey(hash: string): Key | null {
  const raw = hash.replace(/^#/, "");
  if (!raw.startsWith(PREFIX)) return null;
  let body: string;
  try { body = decodeURIComponent(raw.slice(PREFIX.length)); } catch { return null; }
  const [named, nth = "1"] = body.split(NTH);
  const [head = "", tail = ""] = named.split(BETWEEN);
  const list = (part: string) => part.split("-").filter(Boolean);
  if (!list(head).length || !/^[1-9]\d{0,3}$/.test(nth)) return null;
  return { head: list(head), tail: list(tail), nth: Number(nth) };
}

/** First and last word of the passage a key names, or null when the text no longer holds it. */
function locate(words: readonly Word[], { head, tail, nth }: Key): [number, number] | null {
  let seen = 0;
  for (let at = 0; at < words.length; at += 1) {
    if (!startsAt(words, head, at)) continue;
    let end = at + head.length - 1;
    if (tail.length) {
      let next = at + head.length;
      while (next < words.length && !startsAt(words, tail, next)) next += 1;
      if (next >= words.length) return null;
      end = next + tail.length - 1;
    }
    seen += 1;
    if (seen === nth) return [at, end];
  }
  return null;
}

const writeKey = ({ head, tail, nth }: Key) =>
  `#${PREFIX}${head.map(encodeURIComponent).join("-")}${tail.length ? BETWEEN + tail.map(encodeURIComponent).join("-") : ""}${nth > 1 ? NTH + nth : ""}`;

/** The shortest address that comes back to exactly these words. */
function nameWords(words: readonly Word[], from: number, to: number): string | null {
  const said = words.slice(from, to + 1).map((word) => word.text);
  const shapes = said.length <= WHOLE
    ? [{ head: said, tail: [] as string[] }]
    : Array.from({ length: MOST_EDGE - LEAST_EDGE + 1 }, (_, index) => LEAST_EDGE + index)
        .filter((edge) => edge * 2 <= said.length)
        .map((edge) => ({ head: said.slice(0, edge), tail: said.slice(-edge) }));
  for (const shape of shapes) {
    for (let nth = 1; nth <= 50; nth += 1) {
      const key = { ...shape, nth };
      const found = locate(words, key);
      if (!found || found[0] > from) break;
      if (found[0] === from && found[1] === to) return writeKey(key);
    }
  }
  return null;
}

function rangeOf({ chunks, words }: ReadText, from: number, to: number): Range {
  const range = document.createRange();
  const place = (offset: number, ending: boolean) => {
    let chunk = chunks[0];
    for (const next of chunks) {
      if (ending ? next.start >= offset : next.start > offset) break;
      chunk = next;
    }
    return [chunk.node, Math.min(offset - chunk.start, chunk.node.length)] as const;
  };
  range.setStart(...place(words[from].start, false));
  range.setEnd(...place(words[to].end, true));
  return range;
}

export interface Passage { hash: string; quote: string; range: Range }

/** What a selection says, in whole words, with the address that leads back to it. */
export function passageFrom(root: Element, selected: Range): Passage | null {
  const text = readText(root);
  const inside = text.chunks.filter(({ node }) => selected.intersectsNode(node));
  if (!inside.length) return null;
  const [first, last] = [inside[0], inside[inside.length - 1]];
  const start = first.start + (selected.startContainer === first.node ? selected.startOffset : 0);
  const end = last.start + (selected.endContainer === last.node ? selected.endOffset : last.node.length);
  const from = text.words.findIndex((word) => word.end > start);
  let to = text.words.length - 1;
  while (to >= 0 && text.words[to].start >= end) to -= 1;
  // One word is a tap on a phone, not a passage.
  if (from < 0 || to <= from) return null;
  const hash = nameWords(text.words, from, to);
  if (!hash) return null;
  // The quotation keeps the marks the reader selected around its words, such as a full stop.
  const opening = Math.min(text.words[from].start, Math.max(start, text.words[from - 1]?.end ?? 0));
  const closing = Math.max(text.words[to].end, Math.min(end, text.words[to + 1]?.start ?? end));
  return { hash, quote: textBetween(text, opening, closing), range: rangeOf(text, from, to) };
}

function textBetween({ chunks }: ReadText, start: number, end: number): string {
  let out = "";
  let reached = start;
  for (const { node, start: at } of chunks) {
    if (at + node.length <= start || at >= end) continue;
    if (at > reached && out) out += " ";
    out += node.data.slice(Math.max(0, start - at), end - at);
    reached = at + node.length;
  }
  return out.replace(/\s+/g, " ").trim();
}

/** The address of a sentence known by its text, such as one of the author's key lines. */
export function passageHash(sentence: string): string | null {
  const said = plainWords(sentence);
  if (said.length < 2) return null;
  return writeKey(said.length <= WHOLE ? { head: said, tail: [], nth: 1 } : { head: said.slice(0, LEAST_EDGE), tail: said.slice(-LEAST_EDGE), nth: 1 });
}

export const isPassageHash = (hash: string): boolean => readKey(hash) !== null;

/** The passage a shared address names, or null when the piece no longer says it. */
export function findPassage(root: Element, hash: string): Range | null {
  const key = readKey(hash);
  if (!key) return null;
  const text = readText(root);
  const found = locate(text.words, key);
  return found && rangeOf(text, ...found);
}
