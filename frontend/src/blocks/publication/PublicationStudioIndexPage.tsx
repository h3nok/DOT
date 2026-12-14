import { ArrowRight, BookOpenText, FilePlus2, Flame, Inbox, Loader2, Mail, PanelsTopLeft, PenLine, Users } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import {
  fetchPublicationProjects,
  type PublicationProjectRead,
} from "../../services/OrchestratorPublicationService";
import { AmmButton } from "../amm/AmmControls";
import { CreateBookProject } from "./components/CreateBookProject";
import { BookOneStudioPanel } from "./book/BookOneStudioPanel";
import { findBookOneProject, isBookOneProject } from "./book/bookOneStudio";
import { StudioMasthead, StudioShell } from "./studio/StudioShell";
import "./book/studio-home.css";

function Desk({ to, icon, title, detail }: { to: string; icon: ReactNode; title: string; detail: string }) {
  return <li><Link to={to} className="studio-desk-link">
    <span className="studio-desk-icon" aria-hidden="true">{icon}</span>
    <span className="studio-desk-copy"><strong>{title}</strong><small>{detail}</small></span>
    <ArrowRight className="studio-desk-arrow" aria-hidden="true" />
  </Link></li>;
}

function RailSection({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return <section className="studio-rail-section" aria-labelledby={id}>
    <h2 id={id} className="dot-label dot-micro">{title}</h2>
    {children}
  </section>;
}

/** The Studio home: the book in hand, every other desk one step away. */
export default function PublicationStudioIndexPage() {
  const [projects, setProjects] = useState<PublicationProjectRead[]>([]);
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
    return () => abort.abort();
  }, []);

  const otherProjects = projects.filter(project => !isBookOneProject(project));

  return (
    <StudioShell>
      <StudioMasthead
        eyebrow="Private workspace"
        title="Studio"
        lede="Write, dictate, revise, and publish: the book, essays and letters, and every page of the site."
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
            <BookOneStudioPanel project={findBookOneProject(projects)} />
          )}
        </div>

        <aside className="studio-rail" aria-label="Studio desks">
          <RailSection id="studio-rail-write" title="Write">
            <ul className="studio-desks">
              <Desk to="/studio/writing" icon={<PenLine />} title="Essay or letter" detail="Import Markdown or start blank" />
              <Desk to="/studio/writing?series=amm" icon={<Flame />} title="AMM edition" detail="Chapters and letters of the Manifesto" />
            </ul>
          </RailSection>
          <RailSection id="studio-rail-pages" title="Pages">
            <ul className="studio-desks">
              <Desk to="/studio/pages/dot" icon={<PanelsTopLeft />} title="DOT’s pages" detail="Home featured item, Book One, About, and more" />
              <Desk to="/studio/pages/amm" icon={<PanelsTopLeft />} title="AMM’s pages" detail="Featured edition, landing, figures, inquiry" />
            </ul>
          </RailSection>
          <RailSection id="studio-rail-people" title="Readers and mail">
            <ul className="studio-desks">
              <Desk to="/studio/newsletter" icon={<Mail />} title="Newsletter" detail="Prepare and send an edition" />
              <Desk to="/studio/inbox" icon={<Inbox />} title="Contact inbox" detail="Messages from the contact page" />
              <Desk to="/studio/people" icon={<Users />} title="People" detail="Subscribers, members, invitations" />
            </ul>
          </RailSection>
          <RailSection id="studio-rail-books" title="Other books">
            {!loading && !error && otherProjects.length > 0 && (
              <ul className="studio-desks">
                {otherProjects.map(project => (
                  <Desk key={project.id} to={`/studio/${encodeURIComponent(project.id)}`} icon={<BookOpenText />} title={project.title} detail={`${project.status} · ${project.visibility}`} />
                ))}
              </ul>
            )}
            <CreateBookProject />
          </RailSection>
        </aside>
      </div>
    </StudioShell>
  );
}
