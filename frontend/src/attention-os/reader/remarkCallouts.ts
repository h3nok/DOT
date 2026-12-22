import { calloutLabel } from "./editorialGrammar";
import type { ManuscriptNode as Node } from "./manuscriptTree";

const words = (node: Node): string => node.value ?? (node.children ?? []).map(words).join("");
const blank = (node: Node) => node.type === "break" || (node.type === "text" && !node.value?.trim());

/**
 * Callouts in a post. The label is a line of its own on the page even when the author typed the
 * words straight after it, so the page never sets the words as if they were the label.
 */
export function remarkCallouts() {
  return (tree: Node): void => {
    for (const block of tree.children ?? []) {
      const opening = block.type === "blockquote" ? block.children?.[0] : undefined;
      if (opening?.type !== "paragraph" || !opening.children) continue;
      const bold = opening.children[0]?.type === "strong";
      const form = calloutLabel(bold ? `**${words(opening.children[0])}**` : words(opening))?.form;
      if (!form) continue;
      block.data = { ...block.data, hProperties: { ...block.data?.hProperties, "data-editorial-form": form } };
      const rest = bold ? opening.children.slice(1) : [];
      if (rest[0]?.type === "text") rest[0] = { ...rest[0], value: rest[0].value!.replace(/^:?\s*/, "") };
      while (rest.length && blank(rest[0])) rest.shift();
      if (rest.length) block.children!.splice(0, 1, { ...opening, children: [opening.children[0]] }, { ...opening, children: rest });
    }
  };
}
