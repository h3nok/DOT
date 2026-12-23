import { calloutLabel, claimLevelFromLabel, type ClaimLevel, type EditorialFormId } from "./editorialGrammar";
import { headingSlug } from "./headingSlug";
import { asProse, keyLineRanges, markParagraph } from "./keyLines";
import { parseManuscript, type ManuscriptNode as Node } from "./manuscriptTree";

/**
 * One manuscript, read three ways. This module takes the Markdown apart so the
 * reader can show the author's marked lines on their own, or the piece one
 * passage at a time. It only divides: every string it returns is a slice of the
 * author's source, in the author's order.
 */

interface Span { from: number; to: number }

export interface KeyLine {
  /** The whole sentence the author marked words in, as Markdown, marks kept: a phrase alone can lose its qualifier. Link targets follow it. */
  source: string;
  /** Where that sentence sits in the manuscript. */
  at: { from: number; to: number };
  /** How many marks the sentence holds. */
  marks: number;
  /** Where the line's passage begins in the manuscript. */
  from: number;
  /** The whole passage the line belongs to, as Markdown. */
  passage: string;
  /** The line is its own paragraph, so there is no wider passage to open. */
  held: boolean;
  /** The level its author declared, so a hypothesis never travels as a fact. */
  claimLevel?: ClaimLevel;
}

export type PassageKind = "text" | "held" | "callout" | "block";

export interface Passage {
  /** The passage as Markdown: a slice of the manuscript. */
  source: string;
  kind: PassageKind;
  /** Where the slice's block begins in the manuscript. */
  from: number;
  /** The end of the sentence just before, as plain words, when this is a later part of one paragraph. */
  before?: string;
  form?: EditorialFormId;
  /** The level declared at the start of the paragraph, when this is a later part of it. */
  claimLevel?: ClaimLevel;
}

/** What stands under one heading; the opening has no title. */
export interface PieceSection {
  title: string;
  id: string;
  /** Headings above this one that have no text of their own, so the piece's shape is not lost with them. */
  above: string[];
  lines: KeyLine[];
  passages: Passage[];
}

export interface Piece {
  sections: PieceSection[];
  lines: KeyLine[];
  passages: Passage[];
  /** The heading where the reading ends and the references begin. */
  apparatus?: string;
  /** The piece has notes of its own, set after its last sentence. */
  notes: boolean;
}

/** The reading ends where the apparatus begins. */
const APPARATUS = /^(?:(?:sources?|references|notes|footnotes|endnotes)(?: (?:and|&) (?:sources?|references|notes))?|(?:source|reference) notes|bibliography|works cited|further reading):?$/i;
/** A paragraph is a thought, and is shown whole up to this many words. */
export const WHOLE_WORDS = 90;
/** A longer one divides at sentence ends into parts no longer than this. */
export const PART_WORDS = 75;

const plain = (node: Node): string => (node.type === "text" || node.type === "inlineCode" ? node.value ?? "" : (node.children ?? []).map(plain).join(""));
/** Markdown as the words a reader sees, without marks or note numbers. */
export const plainText = (markdown: string): string => plain(parseManuscript(markdown.replaceAll("==", "").replace(/\[\^[^\]\s]+\]/g, ""))).trim();
const countWords = (value: string) => value.match(/[\p{L}\p{N}][\p{L}\p{N}’'-]*/gu)?.length ?? 0;
const start = (node: Node) => node.position?.start.offset ?? 0;
const end = (node: Node) => node.position?.end.offset ?? 0;

const paragraphsIn = (node: Node): Node[] => (node.type === "paragraph" ? [node] : (node.children ?? []).flatMap(paragraphsIn));

/** The level a paragraph opens with: “**Hypothesis:** …”, inside or outside a mark. */
function declaredLevel(node: Node): ClaimLevel | undefined {
  const first = node.children?.find((child) => child.type !== "text" || child.value?.trim());
  if (first?.type === "keyLine") return declaredLevel(first);
  return first?.type === "strong" ? claimLevelFromLabel(plain(first).trim()) : undefined;
}

const ABBREVIATION = /(?:^|[\s("“])(?:(?:\p{Lu}\.)+|Mr\.|Mrs\.|Ms\.|Dr\.|St\.|vs\.|e\.g\.|i\.e\.|No\.|Vol\.|pp?\.|ch\.|Jan\.|Feb\.|Aug\.|Sept?\.|Oct\.|Nov\.|Dec\.)\s*$/u;

/** Offsets in `text` where a sentence ends and another begins. */
export function sentenceBreaks(text: string): number[] {
  const breaks: number[] = [];
  // A line that wraps in the source is not the end of a sentence.
  text = text.replace(/[\r\n\u2028\u2029]/g, " ");
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    for (const part of new Intl.Segmenter("en", { granularity: "sentence" }).segment(text)) {
      if (part.index > 0) breaks.push(part.index);
    }
  } else {
    for (const match of text.matchAll(/[.!?…]["”’')\]]*\s+(?=["“‘(]?[\p{Lu}\p{N}])/gu)) breaks.push(match.index + match[0].length);
  }
  return breaks.filter((at) => /\s$/.test(text.slice(0, at)) && !ABBREVIATION.test(text.slice(0, at)));
}

/**
 * Hide everything that must not be cut (links, emphasis, marks, code) behind
 * filler of the same length, keeping a closing full stop at the filler's end so
 * a marked sentence still ends as a sentence. Offsets stay those of the source.
 */
function maskInline(source: string, paragraph: Node, base: number, sourceMarks: readonly Span[]): string {
  // A quotation's marker at the start of a wrapped line is not one of its words.
  const chars = source.replace(/\n[ \t]*(?:>[ \t]?)*/g, (wrap) => " ".repeat(wrap.length)).split("");
  const hide = (from: number, to: number) => {
    const inner = source.slice(from, to);
    const ending = /([.!?…])["”’')\]]*(?:==|[*_~`]+)?$/.exec(inner)?.[1];
    // The filler opens like a sentence, so a mark never moves the place where its sentence begins.
    for (let at = from; at < to; at += 1) chars[at] = "x";
    if (/^[^\p{L}\p{N}]*[\p{Lu}\p{N}]/u.test(inner)) chars[from] = "X";
    if (ending) chars[to - 1] = ending;
  };
  for (const child of paragraph.children ?? []) {
    if (child.type === "break") chars.fill(" ", start(child) - base, end(child) - base);
    else if (child.type !== "text") hide(start(child) - base, end(child) - base);
  }
  for (const { from, to } of sourceMarks) hide(from, to);
  // A numbered citation belongs to the sentence before it: “abroad.[1]”.
  for (const cited of source.matchAll(/[.!?…]["”’')]*(?:\[\d+\])+/g)) {
    if (!/x/i.test(chars[cited.index])) hide(cited.index, cited.index + cited[0].length);
    chars[cited.index + cited[0].length - 1] = cited[0][0];
  }
  return chars.join("");
}

const TAIL_WORDS = 18;
/** The last words of a sentence, without its Markdown: enough to know the paragraph goes on. */
function tail(sentence: string): string {
  const words = plainText(sentence).split(/\s+/);
  return words.length > TAIL_WORDS + 4 ? `… ${words.slice(-TAIL_WORDS).join(" ")}` : words.join(" ");
}

/** A paragraph's sentences as places in the manuscript, never cutting a link, emphasis, mark or citation. */
export function sentencesIn(markdown: string, paragraph: Node, ranges: readonly Span[]): Span[] {
  const from = start(paragraph);
  const to = end(paragraph);
  const marks = ranges.filter((range) => range.from >= from && range.to <= to).map((range) => ({ from: range.from - from, to: range.to - from }));
  const cuts = [from, ...sentenceBreaks(maskInline(markdown.slice(from, to), paragraph, from, marks)).map((at) => from + at), to];
  return cuts.slice(1).map((next, index) => ({ from: cuts[index], to: next }));
}

/** Group sentences into the fewest parts the limit allows, as evenly as their lengths let them fall. */
function evenParts(words: readonly number[]): number[][] {
  let parts = 1;
  let filled = 0;
  for (const count of words) {
    if (filled && filled + count > PART_WORDS) { parts += 1; filled = 0; }
    filled += count;
  }
  const sums = words.reduce<number[]>((total, count) => [...total, total[total.length - 1] + count], [0]);
  const cost = (from: number, to: number) => {
    const length = sums[to] - sums[from];
    return length * length + (to - from > 1 && length > PART_WORDS ? 1e6 : 0);
  };
  let best = words.map((_, end) => ({ cost: cost(0, end + 1), cuts: [0] }));
  for (let part = 2; part <= parts; part += 1) {
    best = words.map((_, end) => {
      let found = { cost: Infinity, cuts: [0] };
      for (let from = 1; from <= end; from += 1) {
        const total = best[from - 1].cost + cost(from, end + 1);
        if (total < found.cost) found = { cost: total, cuts: [...best[from - 1].cuts, from] };
      }
      return found;
    });
  }
  const { cuts } = best[words.length - 1];
  return cuts.map((from, index) => Array.from({ length: (cuts[index + 1] ?? words.length) - from }, (_, at) => from + at));
}

/** Divide a long paragraph at sentence ends; each later part knows the sentence it follows. */
export function divideParagraph(markdown: string, paragraph: Node = parseManuscript(markdown).children![0], ranges: readonly Span[] = keyLineRanges(markdown)): { source: string; before?: string }[] {
  const source = markdown.slice(start(paragraph), end(paragraph));
  if (countWords(source) <= WHOLE_WORDS) return [{ source }];
  const sentences = sentencesIn(markdown, paragraph, ranges);
  const at = (index: number) => markdown.slice(sentences[index].from, sentences[index].to);
  return evenParts(sentences.map((_, index) => countWords(at(index)))).map((part, index) => {
    const words = part.map(at).join("").trim();
    return index === 0 ? { source: words } : { source: asProse(words), before: tail(at(part[0] - 1)) };
  });
}

const cites = (node: Node): boolean => node.type === "footnoteReference" || (node.children ?? []).some(cites);

export function readPiece(markdown: string): Piece {
  const tree = parseManuscript(markdown);
  const ranges = keyLineRanges(markdown);
  const definitions = (tree.children ?? [])
    .filter((node) => node.type === "definition")
    .map((node) => markdown.slice(start(node), end(node)));
  // Link targets travel with each slice. Footnote markers stay in the full text, beside their notes.
  const targets = definitions.length ? `\n\n${definitions.join("\n\n")}` : "";
  const slice = (source: string) => source.replace(/\[\^[^\]\s]+\]/g, "") + targets;

  const sections: PieceSection[] = [{ title: "", id: "", above: [], lines: [], passages: [] }];
  /** The headings the present section stands under, outermost first. */
  let under: { depth: number; section: PieceSection }[] = [];
  let apparatus: string | undefined;
  const notes = cites(tree) && (tree.children ?? []).some((node) => node.type === "footnoteDefinition");

  for (const node of tree.children ?? []) {
    if (node.type === "definition" || node.type === "footnoteDefinition" || node.type === "html" || node.type === "thematicBreak") continue;
    const from = start(node);
    const source = markdown.slice(from, end(node));
    if (node.type === "heading") {
      const title = plain(node);
      if (APPARATUS.test(title.trim())) { apparatus = headingSlug(title); break; }
      const depth = node.depth ?? 2;
      under = under.filter((parent) => parent.depth < depth);
      // The piece's own title is at the top of the page already.
      const above = under.filter((parent) => parent.depth > 1 && !parent.section.passages.length && !parent.section.lines.length).map((parent) => parent.section.title);
      const section = { title, id: headingSlug(title), above, lines: [], passages: [] };
      under.push({ depth, section });
      sections.push(section);
      continue;
    }
    // Fold markers (`::: depth …`) are the reader's structure, not a passage.
    if (node.type === "paragraph" && /^:::/.test(source)) continue;

    const section = sections[sections.length - 1];
    // Read before marking: a mark's own node has no place in the manuscript.
    const marked = ranges.filter((range) => range.from >= from && range.to <= end(node));
    const sentences = marked.length ? paragraphsIn(node).flatMap((paragraph) => sentencesIn(markdown, paragraph, marked)) : [];
    const parts = node.type === "paragraph" ? divideParagraph(markdown, node, marked) : [];
    const held = node.type === "paragraph" && markParagraph(node, markdown, true);
    const passage = slice(source);
    const claimLevel = node.type === "paragraph" ? declaredLevel(node) : undefined;
    for (const at of sentences) {
      const marks = marked.filter((range) => range.from >= at.from && range.to <= at.to).length;
      if (!marks) continue;
      const words = markdown.slice(at.from, at.to).replace(/\[\^[^\]\s]+\]/g, "").replace(/\s*\n[ \t]*(?:>[ \t]?)*/g, " ").trim();
      const label = claimLevel ? /^(==)?\*\*[^*]+:\*\*\s*/.exec(words) : null;
      section.lines.push({
        source: (label ? `${label[1] ?? ""}${words.slice(label[0].length)}` : words) + targets,
        at, marks, from, passage, held, ...(claimLevel && { claimLevel }),
      });
    }

    const add = (part: string, kind: PassageKind, extra?: Pick<Passage, "form" | "claimLevel" | "before">) => section.passages.push({ source: slice(part), kind, from, ...extra });
    const picture = node.type === "paragraph" && node.children?.length === 1 && node.children[0].type === "image";
    // The reader has just passed the picture that opens the piece.
    if (picture && sections.length === 1 && section.passages.length === 0) continue;
    if (held) add(source, "held");
    else if (node.type === "paragraph" && !picture) {
      parts.forEach((part, index) => add(part.source, "text", index > 0 ? { before: part.before, ...(claimLevel && { claimLevel }) } : undefined));
    } else if (node.type === "blockquote") add(source, "callout", { form: calloutLabel(source.replace(/^>[ \t]?/gm, ""))?.form });
    else add(source, "block");
  }

  return {
    sections: sections.filter((section) => section.lines.length > 0 || section.passages.length > 0),
    lines: sections.flatMap((section) => section.lines),
    passages: sections.flatMap((section) => section.passages),
    apparatus,
    notes,
  };
}
