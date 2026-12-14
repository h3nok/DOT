import { useEffect, useState } from "react";
import AMM from "../../content/amm.json";
import { useSiteContent } from "../../content/editable";
import { FEATURED_WRITING_KEYS, featuredWriting, fetchWritingIndex, type WritingEntry, type WritingIndex, type WritingFeatureSurface } from "./writingIndex";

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
  if (index === null) return { status: dismissed ? "none" : "loading" };
  const entries = surface === "amm" ? index.entries.filter(entry => entry.label === AMM.series) : index.entries;
  const chosen = featuredWriting(entries, pick, index.unavailable.length === 0);
  if (!chosen) return { status: "none" };

  const { entry } = chosen;
  const edition = `${entry.key}:${entry.releasedAt ?? entry.date}`;
  if (dismissed === edition) return { status: "none" };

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
