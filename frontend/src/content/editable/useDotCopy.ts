import { useMemo } from "react";

import { resolveDocument, resolvePageCopy } from "./dotCopy.js";
import { useSiteContent } from "./SiteContentProvider";

/** A DOT page's copy with the steward's published words in place (ADR-0062). */
export function useDotCopy<T>(name: string, released: T): T {
  const { resolve } = useSiteContent();
  return useMemo(() => resolvePageCopy(name, released, resolve), [name, released, resolve]);
}

/** A Markdown page (about, privacy, terms) with published section overrides. */
export function useDotDocument(name: string, released: string): string {
  const { resolve } = useSiteContent();
  return useMemo(() => resolveDocument(name, released, resolve), [name, released, resolve]);
}
