import { useRef } from "react";
import { Helmet } from "react-helmet-async";
import { Link, Navigate, useParams } from "react-router-dom";
import { ArrowLeft, ArrowRight } from "lucide-react";

import { FocusNav } from "../../attention-os/focus-nav/FocusNav";
import { useReveal } from "../../attention-os/motion";
import { CONCEPTS_ROUTE, conceptRoute } from "../../content/doctrine/conceptRoutes";
import { getDoctrineNode, type DoctrineRelationType } from "../../content/doctrine/doctrineData";
import { useOwnerMode } from "../../dot/useOwnerMode";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { SiteColophon } from "../../shared/SiteColophon";
import { ConceptFilmPlayer } from "../films/ConceptFilmPlayer";
import { CONCEPT_FILMS, findConceptFilm } from "../films/conceptFilms";
import OrchestratorNodeTools from "./OrchestratorNodeTools";
import "../films/films.css";
import "../films/concept-films.css";
import "../academy/academy-hub.css";
import "./concept-page.css";

const RELATION: Record<DoctrineRelationType, string> = {
  "depends-on": "Rests on",
  "leads-to": "Leads to",
  contrasts: "Contrasts with",
  defines: "Defines",
  applies: "Applies to",
};

const KIND: Record<string, string> = {
  foundation: "Foundation",
  claim: "Claim",
  definition: "Definition",
  practice: "Practice",
  question: "Question",
};

/**
 * One concept of Book One, on one page (ADR-0030, 2026-12-12). Its silent film opens the page,
 * and the film's title card is the page's heading. The next screen holds the concept in full, the
 * passage of Book One it derives from, and the concepts it relates to.
 *
 * The film plays only when asked and stops on its last frame (L3). Nothing on the page moves on
 * by itself, and the way on is one action with quiet alternatives (P3).
 */
export default function ConceptPage() {
  const { nodeId } = useParams<{ nodeId?: string }>();
  const film = findConceptFilm(nodeId);
  const page = useRef<HTMLElement>(null);
  useReveal(page);
  const ownerTools = useOwnerMode();
  // The concepts are listed once, in the Academy; an address the book lacks goes there.
  if (!film) return <Navigate to={CONCEPTS_ROUTE} replace />;

  const { node } = film;
  const index = CONCEPT_FILMS.indexOf(film);
  const previous = CONCEPT_FILMS[index - 1];
  const next = CONCEPT_FILMS[index + 1];
  const related = node.related.flatMap((relation) => {
    const target = getDoctrineNode(relation.to);
    return target ? [{ type: relation.type, target }] : [];
  });

  return (
    <PageShell wide className="academy-hub films-palette concept-film concept-page" header={<PageHeader />} footer={<SiteColophon />}>
      <Helmet>
        <title>{`${node.title} — Digital Organism Theory`}</title>
        <meta name="description" content={node.oneLine} />
      </Helmet>

      <article ref={page} aria-labelledby="concept-title">
        <section className="academy-hub-screen concept-page-film">
          <nav className="concept-page-trail dot-label" aria-label="Breadcrumb">
            <Link to="/academy">Academy</Link>
            <span aria-hidden="true">/</span>
            <Link to={CONCEPTS_ROUTE}>Concepts</Link>
            <span aria-hidden="true">/</span>
            <span aria-current="page">{film.number} of {CONCEPT_FILMS.length}</span>
          </nav>
          <ConceptFilmPlayer film={film} heading={{ level: 1, id: "concept-title" }} />
        </section>

        <section className="academy-hub-screen concept-page-text" aria-labelledby="concept-full">
          <header className="academy-hub-heading" data-reveal>
            <p className="dot-label">{KIND[node.kind] ?? node.kind} · {node.source.claimLevel}</p>
            <h2 id="concept-full">The concept in full</h2>
          </header>
          <div className="concept-page-body" data-reveal="1">
            {node.body.split("\n\n").map((paragraph) => paragraph.trim()).filter(Boolean).map((paragraph) => (
              <p key={paragraph.slice(0, 48)}>{paragraph}</p>
            ))}
          </div>
          {related.length > 0 && (
            <section className="concept-page-related" aria-labelledby="concept-related" data-reveal="2">
              <h3 id="concept-related" className="dot-label">Related concepts</h3>
              <ul>
                {related.map(({ type, target }) => (
                  <li key={`${type}-${target.id}`}>
                    <span>{RELATION[type]}</span>
                    <Link to={conceptRoute(target.id)}>{target.title}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div data-reveal="3">
            <FocusNav
              label="Continue"
              primary={{ to: node.source.href, label: `Read the passage · ${node.source.sectionTitle}` }}
              secondary={[
                ...(previous ? [{ to: conceptRoute(previous.id), label: `Previous: ${previous.node.title}`, icon: <ArrowLeft /> }] : []),
                ...(next ? [{ to: conceptRoute(next.id), label: `Next: ${next.node.title}`, endIcon: <ArrowRight /> }] : []),
                { to: CONCEPTS_ROUTE, label: `All ${CONCEPT_FILMS.length} concepts` },
              ]}
            />
          </div>
        </section>
      </article>

      {/* Owner-only tools for this concept; a reader has no use for service readiness. */}
      {ownerTools && <OrchestratorNodeTools node={node} />}
    </PageShell>
  );
}
