import { useEffect, useState } from "react";
import { useSiteContent } from "../../content/editable";
import { FEATURED_WRITING_KEYS, featuredWriting, fetchWritingIndex, writingFor, type WritingEntry, type WritingIndex, type WritingFeatureSurface } from "./writingIndex";

export type FeaturedWritingState =
  | { status: "loading" }
  | { status: "none" }
  | { status: "ready"; entry: WritingEntry; pinned: boolean; dismiss: () => void };

function readDismissal(key: string) {
  try { return window.localStorage.getItem(key); }
  catch { return null; }
}

export function useFeaturedWriting(surface: WritingFeatureSurface): FeaturedWritingState {
  const key = FEATURED_WRITING_KEYS[surface];
  const pick = useSiteContent().resolve(key, "");
  const dismissalKey = `${key}.dismissed`;
  const [dismissed, setDismissed] = useState(() => readDismissal(dismissalKey));
  const [index, setIndex] = useState<WritingIndex | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    void fetchWritingIndex(controller.signal).then(released => {
      if (!controller.signal.aborted) setIndex(released);
    });
    return () => controller.abort();
  }, []);
  if (index === null) return { status: surface === "home" && dismissed ? "none" : "loading" };
  const chosen = featuredWriting(writingFor(surface, index.entries), pick, index.unavailable.length === 0);
  if (!chosen) return { status: "none" };

  const { entry } = chosen;
  const edition = `${entry.key}:${entry.releasedAt ?? entry.date}`;
  // Only the home page's card can be closed; AMM's piece has a screen of its own (ADR-0067).
  if (surface === "home" && dismissed === edition) return { status: "none" };

  return {
    status: "ready",
    ...chosen,
    dismiss: () => {
      setDismissed(edition);
      try { window.localStorage.setItem(dismissalKey, edition); }
      catch { /* The card can still be dismissed for this visit. */ }
    },
  };
}
