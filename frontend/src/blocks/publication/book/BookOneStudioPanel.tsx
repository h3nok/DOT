import { ArrowRight, ArrowUpRight, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";

import {
  DOT_BOOK_ONE_ROUTE,
  fetchBookOneBaseEdition,
  fetchBookOneManuscript,
  type BookOneManuscript,
} from "../../../content/publications/dotBookOne";
import {
  fetchPublicationReleases,
  fetchPublicationSections,
  type PublicationProjectRead,
  type PublicationSectionRead,
} from "../../../services/OrchestratorPublicationService";
import { AmmButton } from "../../amm/AmmControls";
import {
  bringBookOneIntoStudio,
  followsManuscript,
  isSetAside,
  loadManuscriptIntoStudio,
  missingBookOneSections,
  planManuscriptLoad,
  type BookImportProgress,
  type ManuscriptLoadPlan,
} from "./bookOneStudio";

function sectionLabel(section: PublicationSectionRead): string {
  const kind = section.meta?.kind;
  if (kind === "chapter" && section.meta?.number) return `Chapter ${section.meta.number}`;
  return kind ? kind.charAt(0).toUpperCase() + kind.slice(1) : "Section";
}

function duration(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
}

const plural = (count: number) => `${count} ${count === 1 ? "section" : "sections"}`;

/** What loading the manuscript changes, in one clause. */
function loadSummary(plan: ManuscriptLoadPlan): string {
  const changes = [
    plan.replace ? `replaces the text of ${plural(plan.replace)} now in Studio` : "",
    plan.add ? `adds ${plural(plan.add)}` : "",
    plan.setAside ? `sets aside ${plural(plan.setAside)} that this edition does not have` : "",
  ].filter(Boolean);
  return changes.length > 1 ? `${changes.slice(0, -1).join(", ")} and ${changes[changes.length - 1]}` : changes[0] ?? "opens it for editing";
}

/** Book One's chapters, one click from the Studio home (ADR-0062). */
export function BookOneStudioPanel({ project }: { project: PublicationProjectRead | undefined }) {
  const navigate = useNavigate();
  const [sections, setSections] = useState<PublicationSectionRead[] | null>(null);
  const [liveVersion, setLiveVersion] = useState<number | null>(null);
  const [progress, setProgress] = useState<BookImportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  // How many sealed sections Studio still lacks; null when the sealed edition could not be read.
  const [missing, setMissing] = useState<number | null>(null);
  const [sealedTotal, setSealedTotal] = useState<number | null>(null);
  // The manuscript the repository offers for the next edition (ADR-0073).
  const [manuscript, setManuscript] = useState<BookOneManuscript | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState<BookImportProgress | null>(null);
  // The version the site ships with, which readers have when Studio has released nothing newer.
  const [shipped, setShipped] = useState<number | null>(null);
  const baseEdition = typeof project?.meta?.base_edition === "number" ? project.meta.base_edition : 5;
  const subtitle = typeof project?.meta?.subtitle === "string" ? project.meta.subtitle : "Foundations, Agency, and Research";

  useEffect(() => {
    if (!project) return;
    const abort = new AbortController();
    void Promise.all([
      fetchPublicationSections(project.id, undefined, abort.signal),
      fetchPublicationReleases(project.id, undefined, abort.signal).catch(() => []),
      fetchBookOneBaseEdition(abort.signal).catch(() => null),
    ]).then(([nextSections, releases, sealed]) => {
      setSections(nextSections);
      setMissing(sealed ? missingBookOneSections(sealed, nextSections).length : null);
      setSealedTotal(sealed ? sealed.sections.length : null);
      const latest = releases.filter(release => release.status === "published").reduce((max, release) => Math.max(max, release.version), 0);
      setShipped(sealed ? sealed.release.version : null);
      // A Studio release is what readers have only when it is newer than the shipped edition.
      const released = baseEdition + latest;
      setLiveVersion(latest && project.visibility === "public" && (!sealed || released > sealed.release.version) ? released : null);
    }).catch((reason: unknown) => {
      if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : "Book One's chapters could not be listed.");
    });
    return () => abort.abort();
  }, [baseEdition, project]);

  useEffect(() => {
    const abort = new AbortController();
    void fetchBookOneManuscript(abort.signal).then(setManuscript).catch(() => undefined);
    void fetchBookOneBaseEdition(abort.signal).then(base => setShipped(base.release.version)).catch(() => undefined);
    return () => abort.abort();
  }, []);

  async function loadManuscript(offered: BookOneManuscript) {
    setError(null);
    try {
      const id = await loadManuscriptIntoStudio(offered, setLoading);
      navigate(`/studio/${encodeURIComponent(id)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "The manuscript could not be loaded. Try again; nothing is lost.");
      setLoading(null);
      setConfirming(false);
    }
  }

  async function bringIn() {
    setError(null);
    try {
      const id = await bringBookOneIntoStudio(setProgress);
      navigate(`/studio/${encodeURIComponent(id)}`);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Book One could not be opened in Studio. Try again; finished chapters are kept.");
      setProgress(null);
    }
  }

  // Sections the loaded manuscript does not have stay stored and are left out of the edition.
  const inEdition = (sections ?? []).filter(section => !isSetAside(section));
  const setAside = (sections ?? []).length - inEdition.length;
  const loaded = project?.meta?.manuscript;
  // Offered until it has been loaded; afterwards the text in Studio is the author's line edit.
  const offer = manuscript && !followsManuscript(project, manuscript) && (!project || sections !== null) ? manuscript : null;
  // Measured against the sealed edition when it can be read, so a stopped import never looks finished.
  // Once a manuscript is loaded, the manuscript is the measure.
  const complete = Boolean(project && sections && inEdition.length > 0 &&
    (loaded ? inEdition.every(section => section.body_ref)
      : missing !== null ? missing === 0 : sections.every(section => section.body_ref)));
  const parts = new Set(inEdition.map(section => section.meta?.part).filter(Boolean)).size;
  const minutes = inEdition.reduce((total, section) => total + (typeof section.meta?.reading_time_minutes === "number" ? section.meta.reading_time_minutes : 0), 0);

  return <section className="studio-book" aria-labelledby="studio-book-title">
    <header className="studio-book-head">
      <p className="dot-label">Book One · Digital Organism Theory</p>
      <h2 id="studio-book-title" className="studio-book-name">Consciousness: A Digital Organism</h2>
      <p className="studio-book-subtitle">{subtitle}</p>
      <dl className="studio-book-facts">
        <div><dt>Readers have</dt><dd data-live={liveVersion ? "studio" : "sealed"}>{`Version ${liveVersion ?? shipped ?? baseEdition}`}<span>{liveVersion ? "from Studio" : "with the site"}</span></dd></div>
        {complete && <>
          <div><dt>Sections</dt><dd>{inEdition.length}<span>in {parts} parts</span></dd></div>
          <div><dt>Reading</dt><dd>{duration(minutes)}</dd></div>
        </>}
      </dl>
    </header>

    {offer && <div className="studio-book-import" data-manuscript={offer.id}>
      <p className="studio-book-part">{offer.label} · {offer.prepared_at}</p>
      <p>{`The ${offer.label.toLowerCase()} is ready: ${plural(offer.sections.length)}. Loading it ${loadSummary(planManuscriptLoad(offer, sections ?? []))}. Earlier text stays stored, and readers see nothing new until you release.`}</p>
      {confirming
        ? <div className="studio-book-actions">
            <AmmButton variant="primary" disabled={loading !== null} onClick={() => void loadManuscript(offer)}
              icon={loading ? <Loader2 className="studio-spin" /> : undefined} endIcon={<ArrowRight />} label="Load it now" />
            <AmmButton variant="secondary" disabled={loading !== null} onClick={() => setConfirming(false)} label="Not now" />
          </div>
        : <AmmButton variant="primary" onClick={() => setConfirming(true)} endIcon={<ArrowRight />}
            label={`Load the ${offer.label.toLowerCase()} into Studio`} />}
      {loading && <p role="status" className="studio-book-progress">{loading.done < loading.total ? `Loading ${loading.title} · ${loading.done + 1} of ${loading.total}` : "Opening the manuscript…"}</p>}
    </div>}

    {offer && (!project || (sections && !complete)) ? null : !project || (sections && !complete) ? <div className="studio-book-import">
      <p>{project
        ? `${missing !== null && sealedTotal !== null ? `${sealedTotal - missing} of ${sealedTotal} sections are in Studio. ` : "Some chapters have not reached Studio yet. "}Continue to bring in the rest; chapters already here are kept as they are.`
        : "Bring the book into Studio to edit every chapter. The sealed edition stays exactly as it is, and readers see nothing new until you release a new edition."}</p>
      <AmmButton variant="primary" disabled={progress !== null} onClick={() => void bringIn()}
        icon={progress ? <Loader2 className="studio-spin" /> : undefined} endIcon={<ArrowRight />}
        label={project ? "Continue bringing Book One into Studio" : "Bring Book One into Studio"} />
      {progress && <p role="status" className="studio-book-progress">{progress.done < progress.total ? `Opening ${progress.title} · ${progress.done + 1} of ${progress.total}` : "Opening the manuscript…"}</p>}
    </div> : sections === null ? <p role="status" className="studio-book-progress">Listing chapters…</p> : <>
      <ol className="studio-book-contents" aria-label="Contents">
        {inEdition.map((section, index) => <li key={section.id}>
          {section.meta?.part && section.meta.part !== inEdition[index - 1]?.meta?.part && <p className="studio-book-part">{section.meta.part}</p>}
          <Link to={`/studio/${encodeURIComponent(project.id)}?section=${encodeURIComponent(section.meta?.slug ?? "")}`}>
            <span className="studio-book-kind">{sectionLabel(section)}</span>
            <span className="studio-book-title">{section.title}{section.meta?.subtitle && <small>{section.meta.subtitle}</small>}</span>
            <span className="studio-book-time">{typeof section.meta?.reading_time_minutes === "number" ? `${section.meta.reading_time_minutes} min` : ""}</span>
            <span className="studio-book-go" aria-hidden="true"><ArrowRight /></span>
          </Link>
        </li>)}
      </ol>
      {setAside > 0 && <p className="studio-book-progress">{`${plural(setAside)} of version ${baseEdition} ${setAside === 1 ? "is" : "are"} set aside and ${setAside === 1 ? "is" : "are"} not part of this edition.`}</p>}
      <div className="studio-book-actions">
        <AmmButton variant="primary" to={`/studio/${encodeURIComponent(project.id)}`} label="Open the manuscript" endIcon={<ArrowRight />} />
        <AmmButton variant="secondary" to={DOT_BOOK_ONE_ROUTE} target="_blank" rel="noreferrer" label="Read as readers do" endIcon={<ArrowUpRight />} />
      </div>
    </>}
    {error && <p role="alert" className="studio-book-error">{error}</p>}
  </section>;
}
