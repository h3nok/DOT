import { manuscriptTree } from "./manuscriptTree.js";

/**
 * Key lines — the author marks the words that carry the piece.
 *
 *   A sentence with ==the words that matter== inside it.
 *
 *   ==A line that stands alone in its own paragraph.==
 *
 * One mark, two settings. Inside a paragraph the words are set in the page's
 * emphasis colour; alone in a paragraph they become a held line, set large with
 * space around it. The mark never changes a word, and the reader's Key lines
 * view is made only of what the author marked: nothing is ranked or inferred.
 *
 * Every use of the mark (the page, the Studio, the exports) reads the same
 * parsed text, so none of them can see a mark the others miss. Plain JavaScript
 * so the app and the static route materializer share one implementation.
 */

const FENCE = "==";
/** What a mark may sit inside: words set another way are still words. */
const PHRASES = new Set(["strong", "emphasis", "delete", "link", "linkReference"]);
const ENTITY = /^&(?:#\d{1,7}|#[xX][\da-fA-F]{1,6}|[A-Za-z][\dA-Za-z]{1,31});/;

/** Where each character of a parsed text stands in what the author wrote, and which ones a backslash escaped. */
function placeCharacters(written, value) {
  const places = [];
  const escaped = new Set();
  let from = 0;
  for (let at = 0; at < value.length; at += 1) {
    const entity = written[from] === "&" ? ENTITY.exec(written.slice(from, from + 36))?.[0] : undefined;
    if (entity && !value.startsWith(entity, at)) {
      places.push(from);
      from += entity.length;
      continue;
    }
    if (written[from] === "\\" && written[from + 1] === value[at] && /[!-/:-@[-`{-~]/.test(value[at])) {
      escaped.add(at);
      from += 1;
    } else if (written[from] !== value[at]) {
      // Indentation or a quotation's marker, which the parser removed: carry on where they next agree.
      const next = written.indexOf(value[at], from);
      if (next !== -1) from = next;
    }
    places.push(from);
    from += 1;
  }
  return { places, escaped };
}

/** An address written out as its own link: its equals signs belong to it. */
const isAddress = (node) => {
  const words = node.type === "link" && node.children?.length === 1 && node.children[0].type === "text" ? node.children[0].value : null;
  return words !== null && [words, `mailto:${words}`, `http://${words}`].includes(node.url);
};

const isSpace = (char) => char === undefined || /\s/.test(char);
const text = (value) => ({ type: "text", value });

/** Where one run of words opens or closes a mark: `==` that hugs a word, never `===` or ` == `. */
function fences(children, source) {
  const found = [];
  let after = 0;
  children.forEach((node, index) => {
    const start = node.position?.start.offset ?? after;
    const end = node.position?.end.offset ?? children.slice(index + 1).find((next) => next.position)?.position.start.offset ?? source?.length ?? start;
    after = end;
    if (node.type !== "text" || !node.value.includes(FENCE)) return;
    const { places, escaped } = placeCharacters(source?.slice(start, end) ?? "", node.value);
    const neighbour = (at) => (children[at] ? (children[at].type === "break" ? " " : "x") : undefined);
    for (let at = node.value.indexOf(FENCE); at !== -1; at = node.value.indexOf(FENCE, at + FENCE.length)) {
      if (node.value[at - 1] === "=" || node.value[at + 2] === "=") {
        while (node.value[at + 2] === "=") at += 1;
        continue;
      }
      if (escaped.has(at) || escaped.has(at + 1)) continue;
      found.push({
        index,
        at,
        place: start + places[at],
        opens: !isSpace(node.value[at + 2] ?? neighbour(index + 1)),
        closes: !isSpace(node.value[at - 1] ?? neighbour(index - 1)),
      });
    }
  });
  return found;
}

/** Each opening fence with the next that can close it. An unpaired fence stays as the characters the author typed. */
function pairs(children, source) {
  const marks = fences(children, source);
  const found = [];
  for (let i = 0; i < marks.length; i += 1) {
    if (!marks[i].opens) continue;
    const j = marks.findIndex((mark, k) => k > i && mark.closes && (mark.index > marks[i].index || mark.at > marks[i].at + 2));
    if (j === -1) break;
    found.push([marks[i], marks[j]]);
    i = j;
  }
  return found;
}

/** The words set another way that no mark already covers; a mark may sit inside one of them. */
const uncovered = (children, found) => children.filter((node, index) =>
  PHRASES.has(node.type) && node.children && !isAddress(node) && !found.some(([open, close]) => open.index < index && index < close.index));

/** Wrap the marked words among a run of phrasing nodes. */
export function markKeyLines(children, source) {
  const found = pairs(children, source);
  for (const node of uncovered(children, found)) node.children = markKeyLines(node.children, source);
  if (found.length === 0) return children;

  const out = [];
  let index = 0;
  let offset = 0;
  /** Move everything up to a position from the source list into a target list. */
  const take = (target, until) => {
    while (index < until.index) {
      const node = children[index];
      const rest = node.type === "text" && offset > 0 ? text(node.value.slice(offset)) : node;
      if (rest.type !== "text" || rest.value) target.push(rest);
      index += 1;
      offset = 0;
    }
    if (index < children.length && until.at > offset) {
      target.push(text(children[index].value.slice(offset, until.at)));
      offset = until.at;
    }
  };
  for (const [open, close] of found) {
    take(out, open);
    offset = open.at + FENCE.length;
    const inside = [];
    take(inside, close);
    offset = close.at + FENCE.length;
    out.push({ type: "keyLine", data: { hName: "mark", hProperties: { className: ["key-line"] } }, children: inside });
  }
  take(out, { index: children.length, at: 0 });
  return out;
}

const wordsOf = (node) => node.value ?? (node.children ?? []).map(wordsOf).join("");
const LEVEL = /^(?:observation|model|hypothesis|speculation):$/i;

/** A claim's level names the line and is not part of what the author marked, so it stands before the mark. */
function levelFirst(children) {
  const at = children.findIndex((node) => node.type !== "text" || node.value.trim());
  const [label, ...rest] = children[at]?.type === "keyLine" ? children[at].children : [];
  if (label?.type !== "strong" || !LEVEL.test(wordsOf(label).trim()) || rest.length === 0) return children;
  if (rest[0].type === "text") rest[0] = text(rest[0].value.trimStart());
  return [label, text(" "), { ...children[at], children: rest }, ...children.slice(at + 1)];
}

/** Whether one mark is all a paragraph holds. */
function fillsParagraph(children, found) {
  if (found.length !== 1) return false;
  const [[open, close]] = found;
  return children.every((node, index) => {
    if (index > open.index && index < close.index) return true;
    if (node.type !== "text") return false;
    return !(index <= open.index ? node.value.slice(0, index === open.index ? open.at : undefined) : "").trim()
      && !(index >= close.index ? node.value.slice(index === close.index ? close.at + 2 : 0) : "").trim();
  });
}

/** Set a paragraph's marks, and say whether the page holds it alone: only a paragraph of the page itself can be. */
export function markParagraph(node, source, onPage) {
  const held = onPage && fillsParagraph(node.children, pairs(node.children, source));
  node.children = levelFirst(markKeyLines(node.children, source));
  if (held) {
    node.data = { ...node.data, hProperties: { ...node.data?.hProperties, className: [...(node.data?.hProperties?.className ?? []), "held-line"] } };
  }
  return held;
}

export function remarkKeyLines() {
  return (tree, file) => {
    const source = file ? String(file.value) : undefined;
    const visit = (node, onPage) => {
      if (node.type === "paragraph") markParagraph(node, source, onPage);
      else node.children?.forEach((child) => visit(child, node === tree));
    };
    visit(tree, false);
  };
}

/** Every mark in the source, with where it sits, whether it stands alone, and whether bold already holds it. */
export function keyLineRanges(markdown) {
  if (!markdown.includes(FENCE)) return [];
  const ranges = [];
  const collect = (children, bold) => {
    const found = pairs(children, markdown);
    for (const [open, close] of found) ranges.push({ from: open.place, to: close.place + 2, text: markdown.slice(open.place + 2, close.place), held: false, bold });
    for (const node of uncovered(children, found)) collect(node.children, bold || node.type === "strong");
    return found;
  };
  const visit = (node, onPage) => {
    if (node.type !== "paragraph") {
      node.children?.forEach((child) => visit(child, node.type === "root"));
      return;
    }
    const first = ranges.length;
    if (fillsParagraph(node.children, collect(node.children, false)) && onPage) ranges[first].held = true;
  };
  visit(manuscriptTree(markdown), false);
  return ranges.sort((one, other) => one.from - other.from);
}

/** Words that begin like a list, heading or quotation stay words once they open a block of their own. */
export function asProse(words) {
  return words.replace(/^(\d{1,9})([.)])(?=\s|$)/, "$1\\$2").replace(/^(?=(?:[-+*]|#{1,6})(?:\s|$)|>)/, "\\");
}

/**
 * The same Markdown for places that do not know the mark (LinkedIn, Substack,
 * Medium): a key line becomes bold and a held line a quotation, which each of
 * them can show. Code, addresses and unpaired fences are left alone.
 */
export function keyLinesForExport(markdown) {
  return replaceKeyLines(markdown, ({ text: words, held, bold }) => {
    if (held) return `> ${asProse(words).replace(/\n/g, "\n> ")}`;
    return bold ? words : `**${words.replaceAll("**", "")}**`;
  });
}

/** The words alone, for reading aloud, counting and searching. */
export function withoutKeyLineMarks(markdown) {
  return replaceKeyLines(markdown, ({ text: words }) => words);
}

function replaceKeyLines(markdown, replace) {
  let out = "";
  let at = 0;
  for (const range of keyLineRanges(markdown)) {
    out += markdown.slice(at, range.from) + replace(range);
    at = range.to;
  }
  return out + markdown.slice(at);
}

export default remarkKeyLines;
