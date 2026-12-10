import { useEffect, useState } from "react";
import { useSiteContent } from "../../content/editable";
import { FEATURED_WRITING_KEY, featuredWriting, fetchWritingIndex, type WritingEntry, type WritingIndex } from "./writingIndex";

export type FeaturedWritingState =
  | { status: "loading" }
  | { status: "none" }
  | { status: "ready"; entry: WritingEntry; pinned: boolean };

/**
 * What a page features: the author's pick while it is still released, otherwise the newest piece
 * (ADR-0063). With `series`, only that series' pieces are considered (the AMM home): the pick
 * leads there only when it belongs to the series. While the writing index loads the screen is
 * "loading", so the page can hold its place and nothing below it moves when the piece arrives;
 * "none" when there is nothing to show, or when a source is unreachable and the author's pick is
 * not among what arrived.
 */
export function useFeaturedWriting({ series }: { series?: string } = {}): FeaturedWritingState {
  const pick = useSiteContent().resolve(FEATURED_WRITING_KEY, "");
  const [index, setIndex] = useState<WritingIndex | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void fetchWritingIndex(controller.signal).then(released => {
      if (!controller.signal.aborted) setIndex(released);
    });
    return () => controller.abort();
  }, []);
  if (index === null) return { status: "loading" };
  const entries = series ? index.entries.filter(entry => entry.label === series) : index.entries;
  const chosen = featuredWriting(entries, pick, index.unavailable.length === 0);
  return chosen ? { status: "ready", ...chosen } : { status: "none" };
}
