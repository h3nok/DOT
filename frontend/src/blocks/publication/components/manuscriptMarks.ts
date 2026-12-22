import { calloutLabel, claimLevelFromLabel, editorialFormMarkdown, type EditorialFormId } from "../../../attention-os/reader/editorialGrammar";
import { asProse, keyLineRanges, type KeyLineRange } from "../../../attention-os/reader/keyLines";
import { manuscriptTree, parseManuscript, type ManuscriptNode } from "../../../attention-os/reader/manuscriptTree";
import { sentencesIn } from "../../../attention-os/reader/passages";
import type { MarkdownEdit } from "./markdownEditing";

/*
 * The author's marks as edits to the manuscript. Each one changes only the marks and the
 * space around a line, never a word. With nothing selected they act on the sentence (a key
 * line, a large line) or the block (a callout) at the cursor. They read the same parsed text
 * the page does, so a mark goes only where the page can show it: in the words of a paragraph,
 * a list item or a quotation, never around a bullet, inside code or across a heading.
 */

interface Span { from: number; to: number }
interface Paragraph extends Span { node: ManuscriptNode; onPage: boolean }

const FENCE = "==";
const PHRASES = new Set(["strong", "emphasis", "delete", "link", "linkReference"]);

const place = (node: ManuscriptNode): Span => ({ from: node.position?.start.offset ?? 0, to: node.position?.end.offset ?? 0 });
const unchanged = (value: string, start: number, end: number): MarkdownEdit => ({ value, selectionStart: start, selectionEnd: end });
/** How many `==` in a text belong to no mark, and so would be printed. */
const loose = (source: string) => source.split(FENCE).length - 1 - 2 * keyLineRanges(source).length;
/** A mark the page would not read back, such as one closed against a bare web address, is not made. */
const readable = (source: string, edit: MarkdownEdit, start: number, end: number): MarkdownEdit =>
  (loose(edit.value) > loose(source) ? unchanged(source, start, end) : edit);
const within = (inner: Span, outer: Span) => inner.from >= outer.from && inner.to <= outer.to;
const same = (one: Span, other: Span) => one.from === other.from && one.to === other.to;

/** Whether a selection reaches a block; a cursor anywhere on the block's lines counts. */
function reaches(source: string, block: Span, start: number, end: number): boolean {
  if (start < end) return block.from < end && block.to > start;
  const first = source.lastIndexOf("\n", block.from - 1) + 1;
  const last = source.indexOf("\n", block.to);
  return start >= first && start <= (last < 0 ? source.length : last);
}

function paragraphs(source: string, start: number, end: number): Paragraph[] {
  const found: Paragraph[] = [];
  const visit = (node: ManuscriptNode, onPage: boolean) => {
    if (node.type === "paragraph") {
      const span = place(node);
      if (reaches(source, span, start, end)) found.push({ ...span, node, onPage });
    } else node.children?.forEach((child) => visit(child, node.type === "root"));
  };
  visit(manuscriptTree(source), false);
  return found;
}

function trimSpan(source: string, { from, to }: Span): Span {
  while (from < to && /\s/.test(source[from])) from += 1;
  while (to > from && /\s/.test(source[to - 1])) to -= 1;
  return { from, to };
}

/** The claim level a paragraph opens with (“**Hypothesis:** ”), which its lines never leave behind. */
function levelOf(source: string, paragraph: Span): string {
  const label = /^\*\*([^*\n]+?):\*\*\s*/.exec(source.slice(paragraph.from, paragraph.to));
  return label && claimLevelFromLabel(label[1]) ? label[0] : "";
}

/** Grow a span until it cuts no link, emphasis or code; it may sit whole inside one that can hold a mark. */
function widen(children: readonly ManuscriptNode[], span: Span, inside: boolean): Span {
  for (const child of children) {
    const at = place(child);
    if (child.type === "text" || at.to <= span.from || at.from >= span.to || within(at, span)) continue;
    if (inside && PHRASES.has(child.type) && child.children?.length) {
      const words = { from: place(child.children[0]).from, to: place(child.children[child.children.length - 1]).to };
      if (within(span, words)) return widen(child.children, span, inside);
    }
    return widen(children, { from: Math.min(at.from, span.from), to: Math.max(at.to, span.to) }, inside);
  }
  return span;
}

/** What a mark takes in one paragraph: the selected part, or the sentence at the cursor. */
function taken(source: string, paragraph: Paragraph, start: number, end: number, ranges: readonly KeyLineRange[], inside = true): Span | null {
  let span: Span;
  if (start < end) span = { from: Math.max(start, paragraph.from), to: Math.min(end, paragraph.to) };
  else {
    const at = Math.min(Math.max(start, paragraph.from + levelOf(source, paragraph).length), paragraph.to);
    const sentences = sentencesIn(source, paragraph.node, ranges);
    span = sentences.find((sentence) => at < sentence.to) ?? sentences[sentences.length - 1];
  }
  const level = levelOf(source, paragraph).length;
  if (span.from < paragraph.from + level) span.from = Math.min(paragraph.from + level, span.to);
  span = trimSpan(source, span);
  if (span.from >= span.to) return null;
  // Marks the span touches become part of it, and may in turn reach into other words.
  for (let last: Span | null = null; !last || !same(last, span);) {
    last = span;
    span = ranges.reduce((grown, range) => (range.from < grown.to && range.to > grown.from
      ? { from: Math.min(grown.from, range.from), to: Math.max(grown.to, range.to) } : grown), widen(paragraph.node.children ?? [], span, inside));
  }
  return span;
}

/** Take fences out and put others in, and say where a place in the old text now stands. */
function rewrite(source: string, ranges: readonly Span[], marked: readonly Span[]): { value: string; now: (at: number) => number } {
  const edits = [
    ...ranges.flatMap((range) => [{ at: range.from, cut: 2, put: "" }, { at: range.to - 2, cut: 2, put: "" }]),
    ...marked.flatMap((span) => [{ at: span.from, cut: 0, put: FENCE }, { at: span.to, cut: 0, put: FENCE }]),
  ].sort((one, other) => one.at - other.at || one.cut - other.cut);
  let value = "";
  let from = 0;
  for (const edit of edits) {
    value += source.slice(from, edit.at) + edit.put;
    from = edit.at + edit.cut;
  }
  value += source.slice(from);
  const now = (at: number) => edits.reduce((moved, edit) => (edit.at < at ? moved + edit.put.length - Math.min(edit.cut, at - edit.at) : moved), at);
  return { value, now };
}

/** The mark that holds this whole span, if there is one. */
export function keyLineAt(source: string, start: number, end: number): KeyLineRange | null {
  return keyLineRanges(source).find((range) => start >= range.from && end <= range.to) ?? null;
}

function unmark(source: string, ranges: readonly KeyLineRange[]): MarkdownEdit {
  let value = source;
  let selectionStart = 0;
  let grown = 0;
  for (const range of [...ranges].reverse()) {
    const words = range.held ? asProse(range.text) : range.text;
    value = value.slice(0, range.from) + words + value.slice(range.to);
    selectionStart = range.from;
    grown += words.length - (range.to - range.from);
  }
  const last = ranges[ranges.length - 1];
  return { value, selectionStart, selectionEnd: last.to + grown, ...(ranges.length > 1 && { keepSelection: true }) };
}

/** Mark the words as a key line, or take the mark off again. A selection is marked paragraph by paragraph. */
export function toggleKeyLine(source: string, start: number, end: number): MarkdownEdit {
  const marked = keyLineAt(source, start, end);
  if (marked) return unmark(source, [marked]);
  const ranges = keyLineRanges(source);
  const spans = paragraphs(source, start, end).flatMap((paragraph) => taken(source, paragraph, start, end, ranges) ?? []);
  if (!spans.length) return unchanged(source, start, end);
  const already = ranges.filter((range) => spans.some((span) => same(span, range)));
  if (already.length === spans.length) return unmark(source, already);
  const fresh = spans.filter((span) => !already.some((range) => same(span, range)));
  const { value, now } = rewrite(source, ranges.filter((range) => fresh.some((span) => within(range, span))), fresh);
  const edge = (span: Span) => (fresh.includes(span) ? 0 : FENCE.length);
  const [first, last] = [spans[0], spans[spans.length - 1]];
  return readable(source, {
    value,
    selectionStart: now(first.from) + FENCE.length,
    selectionEnd: now(last.to) - edge(last),
    ...(spans.length > 1 && { keepSelection: true }),
  }, start, end);
}

/** True when the cursor's paragraph is one key line and nothing else. */
export function isHeldLineAt(source: string, at: number): boolean {
  return paragraphs(source, at, at).some((paragraph) => keyLineRanges(source).some((range) => range.held && within(range, paragraph)));
}

/** Whether a line at this place can stand alone: a list item or a callout's words belong where they are. */
export function canHold(source: string, start: number, end: number): boolean {
  const quotation = calloutAt(source, start);
  return quotation ? !quotation.form : paragraphs(source, start, end).some((paragraph) => paragraph.onPage);
}

/** Give a line its own paragraph, so the page holds it alone; again, and it is prose once more. */
export function toggleHeldLine(source: string, start: number, end: number): MarkdownEdit {
  if (!canHold(source, start, end)) return unchanged(source, start, end);
  const ranges = keyLineRanges(source);
  const clean = (from: number, to: number) => rewrite(source.slice(from, to), ranges.filter((range) => within(range, { from, to })).map((range) => ({ from: range.from - from, to: range.to - from })), []).value;
  const hold = (words: string) => `${FENCE}${words.trim()}${FENCE}`;

  // The author has long set single lines apart as quotations; each paragraph of one is held whole.
  const quotation = calloutAt(source, start);
  if (quotation) {
    const lines = quoted(clean(quotation.from, quotation.to)).split(/\n[ \t]*\n/).filter((line) => line.trim());
    return readable(source, settle(source, [{ ...quotation, before: "", lines: lines.map(hold), after: "" }]), start, end);
  }
  const found = paragraphs(source, start, end).filter((paragraph) => paragraph.onPage);
  const held = ranges.filter((range) => range.held && found.some((paragraph) => within(range, paragraph)));
  if (held.length === found.length) return unmark(source, held);

  const blocks = found.flatMap((paragraph) => {
    const span = taken(source, paragraph, start, end, ranges, false);
    if (!span) return [];
    const level = levelOf(source, paragraph);
    const before = source.slice(paragraph.from + level.length, span.from).replace(/\\\n\s*$/, "").trimEnd();
    const after = source.slice(span.to, paragraph.to).replace(/^\s*\\\n/, "").trimStart();
    // A claim's level goes with every part of its paragraph, so a hypothesis never stands as a fact.
    return [{
      from: paragraph.from, to: paragraph.to,
      before: before && level + before,
      lines: [hold(level + clean(span.from, span.to))],
      after: after && (level ? level + after : asProse(after)),
    }];
  });
  return blocks.length ? readable(source, settle(source, blocks), start, end) : unchanged(source, start, end);
}

/** Replace each block with its parts, a blank line between them, and select the lines that now stand alone. */
function settle(source: string, blocks: readonly (Span & { before: string; lines: readonly string[]; after: string })[]): MarkdownEdit {
  let value = "";
  let from = 0;
  let selectionStart = -1;
  let selectionEnd = 0;
  let count = 0;
  for (const block of blocks) {
    value += source.slice(from, block.from) + (block.before && `${block.before}\n\n`);
    if (selectionStart < 0) selectionStart = value.length + FENCE.length;
    value += block.lines.join("\n\n");
    selectionEnd = value.length - FENCE.length;
    value += block.after && `\n\n${block.after}`;
    from = block.to;
    count += block.lines.length;
  }
  return { value: value + source.slice(from), selectionStart, selectionEnd, ...(count > 1 && { keepSelection: true }) };
}

/** The callout or quotation around a position: its span, and the kind its label names. */
export function calloutAt(source: string, at: number): (Span & { form?: EditorialFormId }) | null {
  const block = manuscriptTree(source).children?.find((node) => node.type === "blockquote" && reaches(source, place(node), at, at));
  if (!block) return null;
  const span = place(block);
  const text = source.slice(span.from, span.to);
  if (!text.split("\n").every((line) => line.startsWith(">"))) return null;
  return { ...span, form: calloutLabel(quoted(text))?.form };
}

const quoted = (text: string) => text.replace(/^>[ \t]?/gm, "");
const quote = (text: string) => text.split("\n").map((line) => (line ? `> ${line}` : ">")).join("\n");

/** What the essay's callout menu can set: a named callout, or someone else's words as a quotation. */
export type CalloutKind = EditorialFormId | "quotation";
/** The words that name a side of “Said and done” belong to the callout, not to the prose. */
const SIDES = /^\*\*(?:Said|Done):\*\*[ \t]*/gm;

/** “Said and done” writes a word before each side, which only a paragraph can take. */
const takesSides = (blocks: readonly ManuscriptNode[]) => blocks.every((block) => block.type === "paragraph");

/** Set a passage as a callout, change its kind, or (same kind again) return it to prose. */
export function toggleCallout(source: string, start: number, end: number, kind: CalloutKind): MarkdownEdit {
  const set = (words: string) => (kind === "quotation" ? (words ? quote(words) : "> ") : editorialFormMarkdown(kind, words));
  const current = calloutAt(source, start);
  if (current) {
    let words = quoted(source.slice(current.from, current.to));
    if (current.form) words = words.slice(calloutLabel(words)!.length);
    if (current.form === "said-and-done") words = words.replace(SIDES, "");
    if (kind === "said-and-done" && current.form !== kind && !takesSides(parseManuscript(words).children ?? [])) return unchanged(source, start, end);
    return replaceBlock(source, current, (current.form ?? "quotation") === kind ? words.trim() : set(words.trim()));
  }
  const blocks = (manuscriptTree(source).children ?? []).filter((node) => reaches(source, place(node), start, end));
  // A heading already stands out, and its words name the section's address.
  if (blocks.some((node) => node.type === "heading") || (kind === "said-and-done" && !takesSides(blocks))) return unchanged(source, start, end);
  if (!blocks.length) return replaceBlock(source, { from: start, to: start }, set(""));
  const from = source.lastIndexOf("\n", place(blocks[0]).from - 1) + 1;
  const to = place(blocks[blocks.length - 1]).to;
  return replaceBlock(source, { from, to }, set(source.slice(from, to).trim()));
}

/** Put a block in place, apart from its neighbours, with the cursor where its next words go. */
function replaceBlock(source: string, span: Span, block: string): MarkdownEdit {
  const head = source.slice(0, span.from);
  const rest = source.slice(span.to).replace(/^[ \t]+(?=\n|$)/, "");
  const before = head + (!head.trim() || /\n[ \t]*\n$/.test(head) ? "" : head.endsWith("\n") ? "\n" : "\n\n");
  const after = !rest.trim() || /^\n[ \t]*\n/.test(rest) ? "" : rest.startsWith("\n") ? "\n" : "\n\n";
  const empty = block.indexOf("**Said:** \n");
  const at = before.length + (empty < 0 ? block.length : empty + "**Said:** ".length);
  return { value: before + block + after + rest, selectionStart: at, selectionEnd: at };
}

/** Find words in the manuscript whether or not the author has since marked part of them. */
export function findUnmarked(source: string, words: string, from = 0): Span | null {
  const offsets: number[] = [];
  let bare = "";
  const fences = new Set(keyLineRanges(source).flatMap((range) => [range.from, range.from + 1, range.to - 2, range.to - 1]));
  for (let at = 0; at < source.length; at += 1) {
    if (fences.has(at)) continue;
    offsets.push(at);
    bare += source[at];
  }
  const after = offsets.findIndex((at) => at >= from);
  const next = after === -1 ? -1 : bare.indexOf(words, after);
  const found = next >= 0 ? next : bare.indexOf(words);
  return found < 0 || !words ? null : { from: offsets[found], to: offsets[found + words.length - 1] + 1 };
}
