/** The part of an mdast node the Reader and the Studio use. */
export interface ManuscriptNode {
  type: string;
  value?: string;
  url?: string;
  alt?: string | null;
  depth?: number;
  identifier?: string;
  children?: ManuscriptNode[];
  data?: { hName?: string; hProperties?: Record<string, unknown> };
  position?: { start: { offset?: number }; end: { offset?: number } };
}

export declare function placeWords(node: ManuscriptNode, source: string): ManuscriptNode;
export declare function parseManuscript(markdown: string): ManuscriptNode;
export declare function manuscriptImages(markdown: string): Array<{ path: string; alt: string }>;
export declare function manuscriptTree(markdown: string): ManuscriptNode;
