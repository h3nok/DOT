import { ArrowRight, ArrowUpRight, BookOpenText, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import { DOT_BOOK_ONE_ROUTE } from "../../../content/publications/dotBookOne";
import {
  fetchPublicationReleases,
  fetchPublicationSections,
  type PublicationProjectRead,
  type PublicationSectionRead,
} from "../../../services/OrchestratorPublicationService";
import { SectionHeading } from "../../../shared/design-system/Editorial";
import { AmmButton } from "../../amm/AmmControls";
import { bringBookOneIntoStudio, type BookImportProgress } from "./bookOneStudio";

function sectionLabel(section: PublicationSectionRead): string {
  const kind = section.meta?.kind;
  if (kind === "chapter" && section.meta?.number) return `Chapter ${section.meta.number}`;
  return kind ? kind.charAt(0).toUpperCase() + kind.slice(1) : "Section";
}

/** Book One's chapters, one click from the Studio home (ADR-0062). */
export function BookOneStudioPanel({ project }: { project: PublicationProjectRead | undefined }) {
  const navigate = useNavigate();
  const [sections, setSections] = useState<PublicationSectionRead[] | null>(null);
  const [liveVersion, setLiveVersion] = useState<number | null>(null);
  const [progress, setProgress] = useState<BookImportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);
  const baseEdition = typeof project?.meta?.base_edition === "number" ? project.meta.base_edition : null;

  useEffect(() => {
    if (!project) return;
    const abort = new AbortController();
    void Promise.all([
      fetchPublicationSections(project.id, undefined, abort.signal),
      fetchPublicationReleases(project.id, undefined, abort.signal).catch(() => []),
    ]).then(([nextSections, releases]) => {
      setSections(nextSections);
      const latest = releases.filter(release => release.status === "published").reduce((max, release) => Math.max(max, release.version), 0);
      setLiveVersion(latest && project.visibility === "public" ? (baseEdition ?? 0) + latest : null);
    }).catch((reason: unknown) => {
      if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : "Book One's chapters could not be listed.");
    });
    return () => abort.abort();
  }, [baseEdition, project]);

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

  const complete = Boolean(project && sections && sections.length > 0 && sections.every(section => section.body_ref));

  return <section className="studio-book studio-scope" aria-labelledby="studio-book-title">
    <SectionHeading id="studio-book-title" eyebrow="Book One · Digital Organism Theory" title="Consciousness: A Digital Organism">
      <span className="studio-book-edition"><BookOpenText aria-hidden="true" />{liveVersion ? `Version ${liveVersion} · from Studio` : `Version ${baseEdition ?? 5} · sealed`}</span>
    </SectionHeading>
    <p className="dot-lede studio-book-lede">
      {liveVersion ? `Readers have version ${liveVersion}, released from Studio.` : "Readers have the sealed edition."}{" "}
      Edit each chapter as Markdown, dictate, and release a new numbered edition when it is ready. Earlier editions stay preserved.
    </p>

    {!project || (sections && !complete) ? <div className="studio-book-import">
      <p>{project ? "Some chapters have not reached Studio yet. Continue to bring in the rest; chapters already here are kept as they are." : "Book One is not in Studio yet. Bring it in to edit every chapter. The sealed edition stays exactly as it is, and readers see nothing new until you release."}</p>
      <AmmButton variant="primary" disabled={progress !== null} onClick={() => void bringIn()}
        icon={progress ? <Loader2 className="writer-spin" /> : undefined} endIcon={<ArrowRight />}
        label={project ? "Continue bringing Book One into Studio" : "Bring Book One into Studio"} />
      {progress && <p role="status" className="studio-book-progress">{progress.done < progress.total ? `Opening ${progress.title} · ${progress.done + 1} of ${progress.total}` : "Opening the manuscript…"}</p>}
    </div> : sections === null ? <p role="status" className="studio-book-progress">Listing chapters…</p> : <>
      <ol className="studio-book-chapters">
        {sections.map((section, index) => <li key={section.id}>
          {section.meta?.part && section.meta.part !== sections[index - 1]?.meta?.part && <p className="studio-book-part">{section.meta.part}</p>}
          <Link to={`/studio/${encodeURIComponent(project.id)}?section=${encodeURIComponent(section.meta?.slug ?? "")}`}>
            <span className="studio-book-kind">{sectionLabel(section)}</span>
            <span className="studio-book-title">{section.title}{section.meta?.subtitle && <small>{section.meta.subtitle}</small>}</span>
            {typeof section.meta?.reading_time_minutes === "number" && <span className="studio-book-time">{section.meta.reading_time_minutes} min</span>}
            <ArrowRight aria-hidden="true" />
          </Link>
        </li>)}
      </ol>
      <div className="studio-book-actions">
        <AmmButton variant="primary" to={`/studio/${encodeURIComponent(project.id)}`} label="Open the manuscript" endIcon={<ArrowRight />} />
        <AmmButton variant="secondary" to={DOT_BOOK_ONE_ROUTE} target="_blank" rel="noreferrer" label="Read as readers do" endIcon={<ArrowUpRight />} />
      </div>
    </>}
    {error && <p role="alert" className="studio-book-error">{error}</p>}
  </section>;
}
