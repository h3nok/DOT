import { ExternalLink, RotateCcw, Sparkles } from "lucide-react";
import { useEffect, useId, useState } from "react";
import { Link } from "react-router-dom";

import AMM from "../../../content/amm.json";
import { useSiteContent } from "../../../content/editable";
import { ESSAY_FORMAT_LABELS, formatEssayDate } from "../../../content/essays/essays";
import { AmmButton } from "../../amm/AmmControls";
import {
  FEATURED_WRITING_KEYS,
  featuredWriting,
  fetchWritingIndex,
  type WritingIndex,
  type WritingFeatureSurface,
} from "../../blog/writingIndex";
import "./featured-writing-studio.css";

/**
 * Admin Studio control for the featured/latest writing card on `/` and `/amm` (ADR-0063).
 * Defaults to automatic newest standalone piece (excluding book chapters), while letting
 * the steward pin any specific released piece or return to automatic latest in one click.
 */
export function FeaturedWritingStudioCard({ surface }: { surface: WritingFeatureSurface }) {
  const selectId = useId();
  const headingId = useId();
  const { resolve, save, revert } = useSiteContent();
  const fieldKey = FEATURED_WRITING_KEYS[surface];
  const savedPick = resolve(fieldKey, "");

  const [index, setIndex] = useState<WritingIndex | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void fetchWritingIndex(controller.signal).then((released) => {
      if (!controller.signal.aborted) setIndex(released);
    });
    return () => controller.abort();
  }, []);

  const isAmm = surface === "amm";
  const pageName = isAmm ? "AMM Home" : "DOT Home";
  const entries = index
    ? (isAmm ? index.entries.filter((entry) => entry.label === AMM.series) : index.entries)
    : [];
  const complete = index !== null && index.unavailable.length === 0;
  const current = index ? featuredWriting(entries, savedPick, complete) : null;
  const standaloneEntries = entries.filter((entry) => !entry.isChapter);
  const chapterEntries = entries.filter((entry) => entry.isChapter);
  const hasStudioReleases = entries.some((entry) => entry.key.startsWith("writing:"));
  const missingSavedPick = Boolean(savedPick) && index !== null && !entries.some((entry) => entry.key === savedPick);

  async function applyPick(nextKey: string) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (!nextKey) {
        await revert(fieldKey);
        setNotice(`${pageName} now features the latest published piece automatically.`);
      } else {
        await save(fieldKey, nextKey, { publish: true });
        const pickedTitle = entries.find((entry) => entry.key === nextKey)?.title ?? nextKey;
        setNotice(`Featured on ${pageName}: “${pickedTitle}”.`);
      }
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : `Could not update the featured item on ${pageName}.`);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      id="studio-featured-writing"
      className="featured-writing-studio"
      aria-labelledby={headingId}
    >
      <div className="featured-writing-studio__header">
        <div className="featured-writing-studio__titles">
          <span className="featured-writing-studio__badge" data-pinned={Boolean(savedPick) || undefined}>
            <Sparkles aria-hidden="true" />
            {savedPick ? "Pinned in Studio" : "Automatic · Latest piece"}
          </span>
          <h2 id={headingId} className="featured-writing-studio__heading">
            Featured writing on {pageName}
          </h2>
        </div>
        <Link
          to={isAmm ? "/studio/writing?series=amm" : "/studio/writing"}
          className="featured-writing-studio__desk-link"
        >
          Writing Studio →
        </Link>
      </div>

      <p className="featured-writing-studio__summary">
        {current ? (
          <>
            Currently showing{" "}
            <strong>{current.entry.title}</strong>{" "}
            <span className="featured-writing-studio__meta">
              ({ESSAY_FORMAT_LABELS[current.entry.format]} · {formatEssayDate(current.entry.date)}
              {current.pinned ? " · pinned" : " · newest standalone piece"})
            </span>{" "}
            <Link to={current.entry.href} target="_blank" rel="noreferrer" className="featured-writing-studio__open">
              Open <ExternalLink aria-hidden="true" />
            </Link>
          </>
        ) : index === null ? (
          "Checking released essays and Studio publications…"
        ) : !complete ? (
          "The Studio catalog is currently unreachable; the public page hides “Latest” rather than guessing from partial data."
        ) : (
          `No standalone ${isAmm ? "AMM " : ""}essay or letter is released yet. Book chapters stay in the book section unless pinned manually below.`
        )}
      </p>

      <div className="featured-writing-studio__controls">
        <div className="intent-field featured-writing-studio__field">
          <label htmlFor={selectId}>Featured item on {pageName}</label>
          <select
            id={selectId}
            value={savedPick}
            disabled={busy || index === null}
            onChange={(event) => void applyPick(event.target.value)}
          >
            <option value="">
              Automatic — always feature the latest published essay or letter
            </option>
            {missingSavedPick && (
              <option value={savedPick}>
                Current saved pick ({savedPick})
              </option>
            )}
            {standaloneEntries.length > 0 && (
              <optgroup label="Standalone essays, letters & Studio releases (newest first)">
                {standaloneEntries.map((entry) => (
                  <option key={entry.key} value={entry.key}>
                    {entry.title} ({ESSAY_FORMAT_LABELS[entry.format]} · {entry.date})
                  </option>
                ))}
              </optgroup>
            )}
            {chapterEntries.length > 0 && (
              <optgroup label="Book chapters (manual pin only)">
                {chapterEntries.map((entry) => (
                  <option key={entry.key} value={entry.key}>
                    {entry.title} ({entry.date})
                  </option>
                ))}
              </optgroup>
            )}
          </select>
        </div>

        {savedPick && (
          <AmmButton
            variant="secondary"
            disabled={busy}
            icon={<RotateCcw />}
            label="Use latest automatically"
            onClick={() => void applyPick("")}
          />
        )}
      </div>

      {import.meta.env.DEV && index !== null && complete && !hasStudioReleases && (
        <p className="featured-writing-studio__dev-note">
          Local preview reads your local Studio database (`127.0.0.1:8000`). Pieces published on the live site (such as <em>Death by American Myth</em>) appear here and lead automatically in production.
        </p>
      )}

      {notice && (
        <p role="status" className="featured-writing-studio__notice">
          {notice}
        </p>
      )}
      {error && (
        <p role="alert" className="featured-writing-studio__error">
          {error}
        </p>
      )}
    </section>
  );
}
