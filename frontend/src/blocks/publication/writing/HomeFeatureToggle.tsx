import { useState } from "react";
import { useSiteContent } from "../../../content/editable";
import { FEATURED_WRITING_KEYS, type WritingFeatureSurface } from "../../blog/writingIndex";

/**
 * The steward can feature a released piece until they return the card to the newest.
 */
export function HomeFeatureToggle({ workId, surface = "home" }: { workId: string; surface?: WritingFeatureSurface }) {
  const { resolve, save, revert, canEdit } = useSiteContent();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (!canEdit) return null;
  const page = surface === "amm" ? "AMM page" : "home page";
  const field = FEATURED_WRITING_KEYS[surface];
  const key = `writing:${workId}`;
  const pick = resolve(field, "");
  const here = pick === key;
  async function run(action: () => Promise<unknown>) {
    setBusy(true); setError(null);
    try { await action(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : `The ${page} choice could not be saved.`); }
    finally { setBusy(false); }
  }
  return <div className="writing-home-feature" role="group" aria-label={surface === "amm" ? "AMM page" : "Home page"}>
    <p className="writing-hint" role="status">{here ? `This piece leads the ${page}, and stays there when you publish something newer.`
      : pick ? `The ${page} features another piece you chose.`
      : surface === "amm" ? "The AMM page shows your newest AMM piece, or newest piece without a series, automatically." : "The home page shows your newest piece automatically."}</p>
    <div className="writing-actions">
      {!here && <button type="button" className="dot-pill" disabled={busy} onClick={() => void run(() => save(field, key, { publish: true }))}>Feature this on the {page}</button>}
      {pick && <button type="button" className="dot-pill" disabled={busy} onClick={() => void run(() => revert(field))}>Show the newest piece instead</button>}
    </div>
    {error && <p role="alert" className="writing-error">{error}</p>}
  </div>;
}
