import { useEffect, useState } from "react";
import { useSiteContent } from "../../../content/editable";
import { FEATURED_WRITING_KEY, featuredWriting, fetchWritingIndex, type WritingEntry } from "../../blog/writingIndex";

export type FeaturedWritingState =
  | { status: "loading" }
  | { status: "none" }
  | { status: "ready"; entry: WritingEntry; pinned: boolean };

/**
 * What the home page features: the author's pick while it is still released, otherwise the
 * newest piece (ADR-0063). While the writing index loads the screen is "loading", so the page can
 * hold its place and nothing below it moves when the piece arrives; "none" only when there is
 * nothing to show.
 */
export function useFeaturedWriting(): FeaturedWritingState {
  const pick = useSiteContent().resolve(FEATURED_WRITING_KEY, "");
  const [entries, setEntries] = useState<WritingEntry[] | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void fetchWritingIndex(controller.signal).then(({ entries: released }) => {
      if (!controller.signal.aborted) setEntries(released);
    });
    return () => controller.abort();
  }, []);
  if (entries === null) return { status: "loading" };
  const chosen = featuredWriting(entries, pick);
  return chosen ? { status: "ready", ...chosen } : { status: "none" };
}
