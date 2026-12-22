import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import remarkParse from "remark-parse";
import { unified } from "unified";

const parser = unified().use(remarkParse).use(remarkGfm).use(remarkMath);

/** A manuscript as Markdown blocks and words, each with its place in the source. */
export const parseManuscript = (markdown) => parser.parse(markdown);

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
