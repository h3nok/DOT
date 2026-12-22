import type { ManuscriptNode } from "./manuscriptTree";

export interface KeyLineRange {
  from: number;
  to: number;
  text: string;
  /** The mark is all its paragraph holds, and the paragraph is the page's own. */
  held: boolean;
  /** The mark sits inside bold words. */
  bold: boolean;
}

export declare function markKeyLines(children: ManuscriptNode[], source?: string): ManuscriptNode[];
export declare function markParagraph(node: ManuscriptNode, source: string | undefined, onPage: boolean): boolean;
export declare function remarkKeyLines(): (tree: ManuscriptNode, file?: { value: unknown }) => void;
export declare function asProse(words: string): string;
export declare function keyLinesForExport(markdown: string): string;
export declare function withoutKeyLineMarks(markdown: string): string;
export declare function keyLineRanges(markdown: string): KeyLineRange[];
export default remarkKeyLines;
