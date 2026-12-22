import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import { unified } from "unified";

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkMath);

const ENTITY = /^&(?:#\d{1,7}|#[xX][\da-fA-F]{1,6}|[A-Za-z][\dA-Za-z]{1,31});/;

/** Where each character of a parsed text stands in what the author wrote, which ones a backslash escaped, and where they end. */
export function placeCharacters(written, value) {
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
  return { places, escaped, end: from };
}

const OPENING = { strong: 2, emphasis: 1, delete: 1, link: 1, linkReference: 1 };
export const wordsOf = (node) => node.value ?? (node.children ?? []).map(wordsOf).join("");

/**
 * Give back the places the parser drops. When it finds an address after the fact, as in
 * `[me@example.org]` or `“www.example.org”`, it makes new words and links around it without saying
 * where they stand, and every later question about that paragraph would be answered wrongly.
 */
export function placeWords(node, source) {
  const children = node.children ?? [];
  let at = (node.position?.start.offset ?? 0) + (OPENING[node.type] ?? 0);
  children.forEach((child, index) => {
    if (!child.position) {
      const next = children.slice(index + 1).find((other) => other.position)?.position.start.offset ?? node.position?.end.offset ?? source.length;
      const { end } = placeCharacters(source.slice(at, next), wordsOf(child));
      child.position = { start: { offset: at }, end: { offset: Math.min(at + end, next) } };
    }
    at = child.position.end.offset;
    placeWords(child, source);
  });
  return node;
}

/** A manuscript as Markdown blocks and words, each with its place in the source. */
export const parseManuscript = (markdown) => placeWords(parser.parse(markdown), markdown);

/** The pictures a manuscript shows, in order, whichever way the author wrote them. */
export function manuscriptImages(markdown) {
  const definitions = new Map();
  const images = [];
  const walk = (node) => {
    if (node.type === "definition" && !definitions.has(node.identifier)) definitions.set(node.identifier, node.url);
    if (node.type === "image" || node.type === "imageReference") images.push(node);
    node.children?.forEach(walk);
  };
  walk(parseManuscript(markdown));
  return images.map((node) => ({ path: (node.url ?? definitions.get(node.identifier) ?? "").replace(/^\.\//, ""), alt: node.alt ?? "" }));
}

let latest = { markdown: null, tree: null };

/** The same tree for the same text, because an editor asks many questions of one draft. Read it; never change it. */
export function manuscriptTree(markdown) {
  if (latest.markdown !== markdown) latest = { markdown, tree: parseManuscript(markdown) };
  return latest.tree;
}
