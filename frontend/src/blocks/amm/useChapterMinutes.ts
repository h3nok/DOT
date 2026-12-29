import { useEffect, useState } from "react";
import { fetchEssayIndex } from "../../content/essays/essays";

/**
 * What a chapter asks of a reader, in the words its button uses: "26 min". `null` while the index
 * loads, so the button can hold the place; nothing at all when the time cannot be known.
 */
export function useChapterMinutes() {
  const [minutes, setMinutes] = useState<Record<string, number> | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    fetchEssayIndex(abort.signal)
      .then(essays => setMinutes(Object.fromEntries(essays.map(essay => [essay.slug, essay.readingMinutes]))))
      .catch(() => { if (!abort.signal.aborted) setMinutes({}); });
    return () => abort.abort();
  }, []);
  return (slug: string) => minutes === null ? null : minutes[slug] ? `${minutes[slug]} min` : undefined;
}
