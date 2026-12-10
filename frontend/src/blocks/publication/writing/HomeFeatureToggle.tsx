import { useState } from "react";
import { useSiteContent } from "../../../content/editable";
import { FEATURED_WRITING_KEY } from "../../blog/writingIndex";

/**
 * The author's say over the home page's writing screen (ADR-0063). By default it shows the
 * newest piece; featuring a piece keeps it there after newer ones are published, until the
 * author returns the screen to the newest. Owner-only, like every other site-content write.
 */
export function HomeFeatureToggle({ workId }: { workId: string }) {
  const { resolve, save, revert, canEdit } = useSiteContent();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!canEdit) return null;
  const key = `writing:${workId}`;
  const pick = resolve(FEATURED_WRITING_KEY, "");
  const here = pick === key;
  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError(null);
    try { await action(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "The home page could not be changed. It is unchanged."); }
    finally { setBusy(false); }
  }
  return <div className="writing-home-feature" role="group" aria-label="Home page">
    <p className="writing-hint" role="status">{here ? "This piece leads the home page, and stays there when you publish something newer."
      : pick ? "The home page features another piece you chose."
      : "The home page shows your newest piece automatically."}</p>
    <div className="writing-actions">
      {!here && <button type="button" className="dot-pill" disabled={busy} onClick={() => void run(() => save(FEATURED_WRITING_KEY, key, { publish: true }))}>Feature this on the home page</button>}
      {pick && <button type="button" className="dot-pill" disabled={busy} onClick={() => void run(() => revert(FEATURED_WRITING_KEY))}>Show the newest piece instead</button>}
    </div>
    {error && <p role="alert" className="writing-error">{error}</p>}
  </div>;
}
