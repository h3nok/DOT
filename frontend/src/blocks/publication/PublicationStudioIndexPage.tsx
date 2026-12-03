import { ArrowRight, BookOpenText, FileText, Inbox, Loader2, Mail, PanelsTopLeft, Users } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";

import {
  fetchPublicationProjects,
  type PublicationProjectRead,
} from "../../services/OrchestratorPublicationService";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { CreateBookProject } from "./components/CreateBookProject";
import { FocusNav } from "../../attention-os/focus-nav/FocusNav";
import { useAuth } from "../../dot/useAuth";
import { BookOneStudioPanel } from "./book/BookOneStudioPanel";
import { findBookOneProject, isBookOneProject } from "./book/bookOneStudio";
import { SectionHeading } from "../../shared/design-system/Editorial";
import "./book/studio-home.css";

function Destination({ to, icon, title, detail }: { to: string; icon: ReactNode; title: string; detail: string }) {
  return <li><Link to={to} className="studio-destination">
    <span className="studio-destination-icon" aria-hidden="true">{icon}</span>
    <span className="studio-destination-copy"><strong>{title}</strong><small>{detail}</small></span>
    <ArrowRight className="studio-destination-arrow" aria-hidden="true" />
  </Link></li>;
}

export default function PublicationStudioIndexPage() {
  const { isOwner } = useAuth();
  const [projects, setProjects] = useState<PublicationProjectRead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
    <PageShell header={<PageHeader />}>
      <header className="border-b border-border/60 pb-8">
        <p className="dot-label">Private workspace</p>
        <h1 className="dot-page-heading mt-2">Studio</h1>
        <p className="dot-lede mt-3 max-w-2xl">Write, dictate, revise, publish.</p>
        <p className="dot-caption mt-3 max-w-xl">
          Book chapters, essays, letters, and every page of the site, in durable Markdown. Speak a draft, hear it read back, read it with a line editor’s lens, and release a finite edition when it is ready.
        </p>
      </header>

      <FocusNav
        label="Start writing"
        className="mt-8 max-w-md"
        primary={{ to: "/studio/writing", label: "Write an essay or letter", icon: <FileText /> }}
      />

      {loading ? (
        <div className="flex min-h-40 items-center justify-center" aria-label="Opening Studio">
          <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" aria-hidden="true" />
        </div>
      ) : error ? (
        <div className="border-b border-border/60 py-10">
          <p role="alert" className="text-sm text-destructive">{error}</p>
          <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
            Sign in as the steward and try again. Public reading remains available outside this workspace.
          </p>
        </div>
      ) : (
        <BookOneStudioPanel project={findBookOneProject(projects)} />
      )}

      {isOwner && <>
        <section className="studio-desk studio-scope" aria-labelledby="studio-pages-title">
          <SectionHeading id="studio-pages-title" eyebrow="Every public word" title="Pages" />
          <ul className="studio-destinations">
            <Destination to="/studio/pages/dot" icon={<PanelsTopLeft />} title="DOT’s pages" detail="Home, Book One, Academy, Writing, About, Contact, Reader list, Privacy, Terms" />
            <Destination to="/studio/pages/amm" icon={<PanelsTopLeft />} title="AMM’s pages" detail="Landing, figures, inquiry, archive, and signup" />
          </ul>
        </section>
        <section className="studio-desk studio-scope" aria-labelledby="studio-publish-title">
          <SectionHeading id="studio-publish-title" eyebrow="Beyond the page" title="Publications and people" />
          <ul className="studio-destinations">
            <Destination to="/studio/newsletter" icon={<Mail />} title="AMM publication desk" detail="AMM chapters, letters, and the newsletter" />
            <Destination to="/studio/inbox" icon={<Inbox />} title="Contact inbox" detail="Messages sent through the contact page" />
            <Destination to="/studio/people" icon={<Users />} title="People" detail="Subscribers, members, and invitations" />
          </ul>
        </section>
      </>}

      <details className="mt-10 border-t border-border/60">
        <summary className="min-h-12 cursor-pointer py-4 text-sm font-semibold">Other book projects</summary>
        <CreateBookProject />
        {!loading && !error && (otherProjects.length === 0 ? (
          <p className="border-b border-border/60 py-8 text-sm text-muted-foreground">No other manuscript projects yet.</p>
        ) : (
          <ul className="divide-y divide-border/60 border-b border-border/60">
            {otherProjects.map((project) => (
              <li key={project.id}>
                <Link
                  to={`/studio/${encodeURIComponent(project.id)}`}
                  className="group flex min-h-24 items-center gap-4 py-5 transition-colors hover:text-[color:var(--organism-accent-strong)]"
                >
                  <span className="dot-surface flex h-10 w-10 shrink-0 items-center justify-center text-muted-foreground">
                    <BookOpenText className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="dot-section-heading block truncate">{project.title}</span>
                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      <span className="dot-chip">{project.type}</span>
                      <span className="dot-chip">{project.status}</span>
                      <span className="dot-chip">{project.visibility}</span>
                    </span>
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-[color:var(--organism-accent-strong)]" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </details>
    </PageShell>
  );
}
