import { ArrowUpRight, BookOpenText, Eye, FilePlus2, Film, Flame, Inbox, Loader2, Mail, PanelsTopLeft, PenLine, Users } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import AMM from "../../content/amm.json";
import {
  fetchPublicationProjects,
  type PublicationProjectRead,
} from "../../services/OrchestratorPublicationService";
import {
  fetchWritingWorkspace,
  fetchWritingWorks,
  type WritingWork,
} from "../../services/OrchestratorWritingService";
import { AmmButton } from "../amm/AmmControls";
import { CreateBookProject } from "./components/CreateBookProject";
import { BookOneStudioPanel } from "./book/BookOneStudioPanel";
import { findBookOneProject, isBookOneProject } from "./book/bookOneStudio";
import { publicationRoute } from "./writing/publicationBridge";
import { StudioMasthead, StudioShell } from "./studio/StudioShell";
import { StudioIndex } from "./studio/StudioParts";
import "./book/studio-home.css";

function RailSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className="studio-rail-section" aria-labelledby={id}>
    <h2 id={id} className="dot-label dot-micro">{title}</h2>
    {children}
  </section>;
}

function workTitle(work: WritingWork): string {
  return work.latest_title?.trim() || work.canonical_slug.replaceAll("-", " ");
}

function workStatusLabel(work: WritingWork): string {
  if (work.lifecycle_state === "released") {
    return work.latest_release_number ? `Version ${work.latest_release_number} · Published` : "Published";
  }
  if (work.lifecycle_state === "withdrawn") return "Withdrawn";
  return work.latest_revision_number ? `Draft · Rev ${work.latest_revision_number}` : "Draft";
}

function StudioWritingDesk({ works }: { works: WritingWork[] }) {
  const sorted = [...works].sort((first, second) =>
    (second.updated_at ?? "").localeCompare(first.updated_at ?? ""),
  );
  const publishedCount = sorted.filter((item) => item.lifecycle_state === "released").length;
  const draftCount = sorted.filter((item) => item.lifecycle_state === "draft").length;
  const ammCount = sorted.filter((item) => item.series === AMM.series).length;

  return (
    <section className="studio-writing-catalog" aria-labelledby="studio-writing-catalog-title">
      <div className="studio-book-head">
        <p className="dot-label dot-micro text-[color:var(--public-rust)]">Essays, letters &amp; announcements</p>
        <h2 id="studio-writing-catalog-title" className="studio-book-name">Your writing</h2>
        <p className="studio-book-subtitle">Revise drafts, update published versions, and announce releases to subscribers and external channels.</p>
      </div>
      <dl className="studio-book-facts">
        <div><dt>Published</dt><dd data-live="studio">{publishedCount}</dd></div>
        <div><dt>Drafts</dt><dd>{draftCount}</dd></div>
        <div><dt>AMM editions</dt><dd>{ammCount}</dd></div>
      </dl>
      {sorted.length === 0 ? (
        <div className="studio-book-import">
          <p>Start a blank draft or import Markdown to publish essays, case studies, and letters on your own domain.</p>
          <div className="studio-book-actions">
            <AmmButton variant="primary" to="/studio/writing" label="Open Writing Studio" icon={<PenLine />} />
            <AmmButton variant="secondary" to="/studio/writing?series=amm" label="Open AMM manuscripts" icon={<Flame />} />
          </div>
        </div>
      ) : (
        <ul className="studio-writing-rows" aria-label="Writing catalog">
          {sorted.map((work) => {
            const published = work.lifecycle_state === "released";
            const isAmm = work.series === AMM.series;
            const publicPath = published
              ? publicationRoute({
                  work_id: work.id,
                  work_slug: work.canonical_slug,
                  address: work.public_address ?? undefined,
                })
              : null;
            const list = isAmm ? "amm" : "all";
            return (
              <li key={work.id} className="studio-writing-row">
                <div className="studio-writing-row__main">
                  <p className="studio-writing-row__meta">
                    <span>{workStatusLabel(work)}</span>
                    {work.series && <> · <span>{work.series === AMM.series ? "AMM" : work.series}</span></>}
                    {work.format && <> · <span>{work.format}</span></>}
                  </p>
                  <h3 className="studio-writing-row__title">
                    <Link to={`/studio/writing?work=${encodeURIComponent(work.id)}`}>{workTitle(work)}</Link>
                  </h3>
                  {work.latest_summary && <p className="studio-writing-row__summary">{work.latest_summary}</p>}
                </div>
                <div className="studio-writing-row__actions">
                  <Link to={`/studio/writing?work=${encodeURIComponent(work.id)}`} className="dot-pill">
                    {published ? "Update / distribute" : "Edit draft"}
                  </Link>
                  {published && (
                    <Link to={`/studio/newsletter?work=${encodeURIComponent(work.id)}&list=${list}`} className="dot-pill">
                      Announce by email
                    </Link>
                  )}
                  {publicPath && (
                    <Link to={publicPath} target="_blank" rel="noreferrer" className="studio-writing-row__read">
                      Read <ArrowUpRight aria-hidden="true" />
                    </Link>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The Studio home: the book in hand, your writing catalog, and every other desk one step away. */
export default function PublicationStudioIndexPage() {
  const [projects, setProjects] = useState<PublicationProjectRead[]>([]);
  const [works, setWorks] = useState<WritingWork[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.title = "Studio — Private workspace";
    const abort = new AbortController();
    void fetchPublicationProjects(undefined, abort.signal)
      .then(setProjects)
      .catch((reason: unknown) => {
        if (reason instanceof DOMException && reason.name === "AbortError") return;
        setError(reason instanceof Error ? reason.message : "The studio could not be opened.");
      })
      .finally(() => setLoading(false));
    void fetchWritingWorkspace(abort.signal)
      .then((space) => fetchWritingWorks(space.id, abort.signal))
      .then((entries) => {
        if (!abort.signal.aborted) setWorks(entries.filter((entry) => entry.kind === "essay"));
      })
      .catch(() => {
        /* Writing desk remains accessible directly even when unconfigured in local fixtures. */
      });
    return () => abort.abort();
  }, []);

  const otherProjects = projects.filter(project => !isBookOneProject(project));

  return (
    <StudioShell>
      <StudioMasthead
        eyebrow="Private workspace"
        title="Studio"
        lede="Write, dictate, revise, publish, and announce: the book, essays and letters, and every page of the site."
        actions={<AmmButton variant="primary" to="/studio/writing" label="New essay or letter" icon={<FilePlus2 />} />}
      />

      <div className="studio-home-grid">
        <div className="studio-home-main">
          {loading ? (
            <p role="status" className="studio-book-progress studio-home-state"><Loader2 className="studio-spin" aria-hidden="true" /> Opening Studio…</p>
          ) : error ? (
            <div className="studio-home-state" role="alert">
              <p className="studio-book-error">{error}</p>
              <p className="studio-rail-note">Sign in as the steward and try again. Public reading remains available outside this workspace.</p>
            </div>
          ) : (
            <>
              <BookOneStudioPanel project={findBookOneProject(projects)} />
              {works !== null && <StudioWritingDesk works={works} />}
            </>
          )}
        </div>

        <aside className="studio-rail" aria-label="Studio desks">
          <RailSection id="studio-rail-write" title="Write">
            <StudioIndex items={[
                { to: "/studio/writing", icon: <PenLine />, title: "Essay or letter", detail: "Import Markdown or start blank" },
                { to: "/studio/writing?series=amm", icon: <Flame />, title: "AMM edition", detail: "Chapters and letters of the Manifesto" },
                { to: "/studio/films", icon: <Film />, title: "Films & placements", detail: "Upload video releases and choose surface slots" },
              ]} />
          </RailSection>
          <RailSection id="studio-rail-pages" title="Pages">
            <StudioIndex items={[
                { to: "/studio/pages/dot", icon: <PanelsTopLeft />, title: "DOT’s pages", detail: "Home featured item, Book One, About, and more" },
                { to: "/studio/pages/amm", icon: <PanelsTopLeft />, title: "AMM’s pages", detail: "Featured edition, landing, figures, inquiry" },
              ]} />
          </RailSection>
          <RailSection id="studio-rail-people" title="Readers and mail">
            <StudioIndex items={[
                { to: "/studio/newsletter", icon: <Mail />, title: "Newsletter", detail: "Prepare and send an edition" },
                { to: "/studio/inbox", icon: <Inbox />, title: "Contact inbox", detail: "Messages from the contact page" },
                { to: "/studio/people", icon: <Users />, title: "People", detail: "Subscribers, members, invitations, support" },
                { to: "/studio/people?view=readership", icon: <Eye />, title: "Readership", detail: "Aggregate pageviews and follower paths" },
              ]} />
          </RailSection>
          <RailSection id="studio-rail-books" title="Other books">
            {!loading && !error && otherProjects.length > 0 && (
              <StudioIndex items={otherProjects.map(project => ({ to: `/studio/${encodeURIComponent(project.id)}`, icon: <BookOpenText />, title: project.title, detail: `${project.status} · ${project.visibility}` }))} />
            )}
            <CreateBookProject />
          </RailSection>
        </aside>
      </div>
    </StudioShell>
  );
}
