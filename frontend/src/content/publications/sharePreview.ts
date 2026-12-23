import { parseManuscript } from "../../attention-os/reader/manuscriptTree.js";

interface Node { type: string; value?: string; children?: Node[] }

const words = (node: Node): string => (node.type === "text" || node.type === "inlineCode" ? node.value ?? "" : node.type === "break" ? " " : (node.children ?? []).map(words).join(""));

/** Long enough to say something, short enough that no app cuts it again. */
const LONGEST = 200;
const ENOUGH = 90;

/**
 * What a shared link says about a piece that has no summary: its own first words, never a line
 * written for it. It ends at a sentence when one falls in reach, and otherwise shows that it
 * goes on. The site build and the Studio's preview both use this, so they always agree.
 */
export function openingWords(markdown: string): string {
  const text = ((parseManuscript(markdown.replaceAll("==", "").replace(/\[\^[^\]\s]+\](?!:)/g, "")).children ?? []) as Node[])
    .filter((node) => node.type === "paragraph")
    .map((node) => words(node).replace(/\s+/g, " ").trim())
    .filter((paragraph) => paragraph && !paragraph.startsWith(":::"))
    .slice(0, 4)
    .join(" ");
  if (text.length <= LONGEST) return text;
  const reach = text.slice(0, LONGEST);
  const sentence = Math.max(...[...reach.matchAll(/[.!?…]["”’')]*(?=\s)/g)].map((match) => match.index + match[0].length), 0);
  return sentence >= ENOUGH ? reach.slice(0, sentence) : `${reach.slice(0, reach.lastIndexOf(" ")).replace(/[\s,;:—–-]+$/, "")}…`;
}
