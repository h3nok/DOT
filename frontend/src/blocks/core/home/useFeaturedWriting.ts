import { useEffect, useState } from "react";
import { useSiteContent } from "../../../content/editable";
import { FEATURED_WRITING_KEY, featuredWriting, fetchWritingIndex, type WritingEntry } from "../../blog/writingIndex";

/**
 * What the home page features: the author's pick while it is still released, otherwise the
 * newest piece (ADR-0063). Nothing at all while writing is loading or unreachable, so the page
 * never shows an empty frame.
 */
export function useFeaturedWriting() {
  const pick = useSiteContent().resolve(FEATURED_WRITING_KEY, "");
  const [entries, setEntries] = useState<WritingEntry[]>([]);
  useEffect(() => {
    const controller = new AbortController();
    void fetchWritingIndex(controller.signal).then(({ entries: released }) => {
      if (!controller.signal.aborted) setEntries(released);
    });
    return () => controller.abort();
  }, []);
  return featuredWriting(entries, pick);
}
