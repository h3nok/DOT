import { ArrowRight } from "lucide-react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";

import { READING_PATHS } from "../../attention-os/reader/readingPaths";
import LANDING_RELEASED from "../../content/academy/landing.json";
import { OPEN_SEAMS_EDITION, openSeams } from "../../content/applied/openSeams";
import filmsData from "../../content/films.json";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { SiteColophon } from "../../shared/SiteColophon";
import { ArchitectureMap } from "../films/ConceptFilmMotifs";
import { CONCEPT_FILM_SECONDS, CONCEPT_FILMS, CONCEPT_MOTIFS } from "../films/conceptFilms";
import { conceptRoute } from "../../content/doctrine/conceptRoutes";
import "../films/films.css";
import "../films/concept-films.css";
import "./academy-hub.css";
import { useDotCopy } from "../../content/editable/useDotCopy";

const BOOK = "/book/digital-organism-theory";
const number = (index: number) => String(index + 1).padStart(2, "0");

/** What the Academy holds, in the order a reader meets it. Each part owns a screen. */
const CONTENTS = [
  { id: "academy-read", label: "Read" },
  { id: "academy-concepts", label: "Concepts" },
  { id: "academy-questions", label: "Open questions" },
] as const;

/** The film's own drawing on its 600 × 600 stage, held at a finished frame. Nothing moves. */
function Still({ children, label }: { children: React.ReactNode; label?: string }) {
  return (
    <svg
      className="concept-film-motif academy-hub-still"
      viewBox="0 0 600 600"
      {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}
    >
      {children}
    </svg>
  );
}

/**
 * The Academy's front page: what it holds, shown rather than described.
 *
 * ADR-0030: it opens with reading, presents only materials that exist, plays no
 * film itself, and claims no course, assessment, or enrolment. The drawings are
 * the films' own, held still.
 */
export default function AcademyPage() {
  const landing = useDotCopy("academy", LANDING_RELEASED);
  return (
    <PageShell wide className="academy-hub films-palette concept-film" header={<PageHeader />} footer={<SiteColophon />}>
      <Helmet>
        <title>{landing.title}</title>
        <meta name="description" content={landing.description} />
      </Helmet>

      <section id="academy-read" className="academy-hub-screen" aria-labelledby="academy-title">
        <div className="academy-hub-opening">
          <header className="academy-hub-heading academy-hub-masthead">
            <p className="dot-label">Digital Organism Theory</p>
            <h1 id="academy-title">{landing.heading}</h1>
            <p>{landing.introduction}</p>
            <nav className="academy-hub-contents" aria-label="In the Academy">
              {CONTENTS.map(({ id, label }, index) => (
                <a key={id} href={`#${id}`}><span aria-hidden="true">{number(index)}</span>{label}</a>
              ))}
            </nav>
          </header>
          <figure className="academy-hub-figure">
            <Still label="DOT’s proposed architecture: T × E (Speculation) outside Big C; RF₀ and Little c within Big C. The Avatar embodies Little c in RF₀, while Little c receives its Reality Stream from outside the Frame.">
              <ArchitectureMap t={CONCEPT_FILM_SECONDS} layer="all" />
            </Still>
            <figcaption>DOT’s proposed architecture: T × E (Speculation) outside Big C; RF₀ and Little c within Big C. The Avatar embodies Little c in RF₀. Little c remains outside the Frame and receives its Reality Stream.</figcaption>
          </figure>
        </div>
        <ol className="academy-hub-grid academy-hub-grid--two" aria-label="Reading paths">
          {READING_PATHS.map((path, index) => (
            <li key={path.id}>
              <Link to={`${BOOK}/${path.steps[0].slug}?path=${path.id}`} className="academy-hub-card">
                <span className="academy-hub-meta" aria-hidden="true">Path {number(index)}</span>
                <h2>{path.label}</h2>
                <p>{path.purpose}</p>
                <ArrowRight className="academy-hub-arrow" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
        <p className="academy-hub-note">
          Both paths use the same fixed, citable edition.{" "}
          <Link className="academy-hub-link" to={BOOK}>View Book One and its contents <ArrowRight aria-hidden="true" /></Link>
        </p>
      </section>

      <section id="academy-concepts" className="academy-hub-screen" aria-labelledby="academy-concepts-title">
        <header className="academy-hub-heading">
          <p className="dot-label">Book One · Edition {CONCEPT_FILMS[0].node.version}</p>
          <h2 id="academy-concepts-title">Concepts</h2>
          <p>The {CONCEPT_FILMS.length} concepts of Book One. Each opens on its own silent film, then the concept in full and the passage it comes from.</p>
        </header>
        <ol className="academy-hub-grid academy-hub-grid--concepts" aria-label="Concepts">
          {CONCEPT_FILMS.map(({ id, number: position, node }) => {
            const { Motif, analogy } = CONCEPT_MOTIFS[id];
            return (
              <li key={id}>
                <Link to={conceptRoute(id)} className="academy-hub-concept">
                  <span className="academy-hub-concept-art"><Still><Motif t={CONCEPT_FILM_SECONDS} /></Still></span>
                  <span className="academy-hub-concept-copy">
                    <span className="academy-hub-meta"><span aria-hidden="true">{position}</span> {node.source.claimLevel}</span>
                    <h3>{node.title}</h3>
                    <span className="academy-hub-definition">{node.oneLine}</span>
                    <span className="academy-hub-analogy">{analogy}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
        <nav className="academy-hub-next" aria-label="More films">
          <Link className="academy-hub-link" to="/film">{filmsData.conceptTour.title}: every concept in one film <ArrowRight aria-hidden="true" /></Link>
          <Link className="academy-hub-link" to="/academy/films">Films and series <ArrowRight aria-hidden="true" /></Link>
        </nav>
        <p className="academy-hub-note">Films play only when started and stop at the end.</p>
      </section>

      <section id="academy-questions" className="academy-hub-screen" aria-labelledby="academy-questions-title">
        <header className="academy-hub-heading">
          <p className="dot-label">Open seams · Edition {OPEN_SEAMS_EDITION}</p>
          <h2 id="academy-questions-title">Open questions</h2>
          <p>Questions Book One identifies as unresolved, each with what would settle it.</p>
          <p>{landing.inquiryIntroduction}</p>
        </header>
        <ol className="academy-hub-seams" aria-label="Open questions">
          {openSeams.map((seam, index) => (
            <li key={seam.id}>
              <Link to={`/applied#${seam.id}`}>
                <span className="academy-hub-meta" aria-hidden="true">{number(index)}</span>
                <span>{seam.title}</span>
                <ArrowRight className="academy-hub-arrow" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ol>
        <nav className="academy-hub-next" aria-label="Continue the inquiry">
          <Link className="academy-hub-link" to="/applied">View all open questions <ArrowRight aria-hidden="true" /></Link>
          <Link className="academy-hub-link" to="/contact?purpose=writing">Ask a question <ArrowRight aria-hidden="true" /></Link>
        </nav>
        <p className="academy-hub-note">{landing.conversationDescription}</p>
      </section>
    </PageShell>
  );
}
