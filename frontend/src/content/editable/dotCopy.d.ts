export interface DotCopySource {
  name: string;
  title: string;
  route: string;
}

export interface DotCopyField {
  source: string;
  group: string;
  route: string;
  path: string;
  key: string;
  label: string;
  text: string;
  markdown: boolean;
}

export type CopyResolver = (key: string, released: string) => string;

export declare const DOT_COPY_PAGES: DotCopySource[];
export declare const DOT_DOCUMENTS: DotCopySource[];
export declare function pageCopyFields(name: string, content: unknown): DotCopyField[];
export declare function documentFields(name: string, markdown: string): DotCopyField[];
export declare function resolvePageCopy<T>(name: string, content: T, resolve: CopyResolver): T;
export declare function resolveDocument(name: string, markdown: string, resolve: CopyResolver): string;
export declare function publishedResolver(blocks: Record<string, unknown> | null | undefined): CopyResolver;
