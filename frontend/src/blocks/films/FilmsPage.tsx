import { useEffect } from "react";
import { Helmet } from "react-helmet-async";
import { Link, Navigate, useLocation } from "react-router-dom";
import {
  ArrowRight,
  ArrowUpRight,
  Play,
  ShieldCheck,
} from "lucide-react";

import { author } from "../../content/author";
import filmsData from "../../content/films.json";
import { pageUrl } from "../../content/pageUrl";
import { AppearanceControl } from "../../organism/AppearanceControl";
import { FocusNav } from "../../attention-os/focus-nav/FocusNav";
import { ShareMenu } from "../../attention-os/share";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { SiteColophon } from "../../shared/SiteColophon";
import { CONCEPTS_ROUTE, conceptRoute } from "../../content/doctrine/conceptRoutes";
import { cinemaRoute } from "../../content/cinema/catalog";
import { useCinemaCatalog } from "../../attention-os/cinema";
import { CONCEPT_FILMS, findConceptFilm } from "./conceptFilms";
import { FilmEpisodeArtwork } from "./FilmEpisodeArtwork";
import { formatDuration } from "./filmTime";
import "./films.css";
import "./concept-films.css";
import { DotButton } from "../../shared/DotButton";
import "./cinema-screening.css";

export default function FilmsPage() {
  const { search } = useLocation();
  const { films: publicCinemaFilms } = useCinemaCatalog();
  useEffect(() => {
    document.title = `${filmsData.eyebrow} — ${author.name}`;
  }, []);

  // Each concept's film now opens its concept's page (ADR-0030, 2026-12-12), so a shared
  // `?concept=` link lands there, beside the concept's words and the passage it comes from.
  const requested = findConceptFilm(new URLSearchParams(search).get("concept"));
  if (requested) return <Navigate to={conceptRoute(requested.id)} replace />;

  return (
    <PageShell
      wide
      className="films-page"
      header={<PageHeader controls={<AppearanceControl placement="inline" />} />}
      footer={<SiteColophon variant="personal" />}
    >
      <Helmet>
        <title>{`${filmsData.eyebrow} — ${author.name}`}</title>
        <meta name="description" content={filmsData.description} />
      </Helmet>

      {/* Masthead: the title on the left, what to do here on the right */}
      <header className="films-masthead">
        <div className="films-masthead-line">
          <p className="dot-label">
            <Link to="/academy" className="films-inline-link">Academy</Link>
            <span aria-hidden="true"> / </span>
            {filmsData.eyebrow}
          </p>
          <p className="films-byline">
            By{" "}
            <Link to="/about" className="films-inline-link">
              {author.name}
            </Link>
          </p>
        </div>

        <div className="films-hero-grid">
          <h1 className="dot-page-heading films-hero-title">
            {filmsData.title}
          </h1>

          <div className="films-hero-aside">
            <p className="films-hero-subtitle">{filmsData.subtitle}</p>
            <div className="films-hero-actions">
              <DotButton href="#screening-room" icon={<Play />} label="Watch the concept films" />
              <a
                href={filmsData.channelUrl}
                target="_blank"
                rel="noreferrer"
                className="films-text-link"
              >
                <span>{filmsData.channelHandle} on YouTube</span>
                <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
              </a>
              <ShareMenu piece={{ url: pageUrl("/academy/films"), title: `${filmsData.title} — ${author.name}` }} align="start" />
            </div>
            <p className="films-privacy-line">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
              <span>{filmsData.privacyNote}</span>
            </p>
          </div>
        </div>
      </header>

      {/* First-party screening rooms: each film opens on its own page (ADR-0030, ADR-0070) */}
      {publicCinemaFilms.length > 0 && <section
        id="featured-films"
        aria-labelledby="featured-films-heading"
        className="films-section"
      >
        <div className="films-section-head films-section-head--split">
          <div>
            <p className="dot-label">First-party cinema</p>
            <h2 id="featured-films-heading" className="films-section-title">
              Visual essays &amp; channel trailers
            </h2>
          </div>
          <div className="films-section-aside">
            <p>
              Each film opens in its own distraction-free screening room here on{" "}
              dotheory.org, with chapters, cited sources, and no third-party tracking.
            </p>
          </div>
        </div>

        <ul className="cinema-catalogue-grid" aria-label="Visual essays and trailers">
          {publicCinemaFilms.map((film) => (
            <li key={film.slug}>
              <Link to={cinemaRoute(film.slug)} className="cinema-catalogue-card">
                <span className="cinema-catalogue-thumb" aria-hidden="true">
                  <img
                    src={film.posterUrl}
                    alt=""
                    width={film.width}
                    height={film.height}
                    loading="lazy"
                    decoding="async"
                    className="cinema-catalogue-img"
                  />
                  <span className="cinema-catalogue-duration">
                    {formatDuration(film.durationSeconds)}
                  </span>
                </span>
                <span className="cinema-catalogue-meta">
                  <span>{film.surface === "amm" ? "AMM" : film.surface === "both" ? "DOT · AMM" : "DOT"}</span>
                  <span aria-hidden="true">·</span>
                  <span>{film.kind}</span>
                </span>
                <span className="cinema-catalogue-title">{film.title}</span>
                <span className="cinema-catalogue-lead">{film.lead}</span>
                <span className="cinema-catalogue-open">
                  <span>Open screening room</span>
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </section>}

      {/* Screening room: one concept's film, then every concept to choose from */}
      <section
        id="screening-room"
        aria-labelledby="screening-room-heading"
        className="films-section"
      >
        <div className="films-section-head films-section-head--split">
          <div>
            <p className="dot-label">Screening room</p>
            <h2 id="screening-room-heading" className="films-section-title">
              A short film for each concept
            </h2>
          </div>
          <div className="films-section-aside">
            <p>{filmsData.conceptFilmsNote}</p>
          </div>
        </div>

        <nav className="concept-film-index" aria-label="Concept films">
          <ol>
            {CONCEPT_FILMS.map((film) => (
              <li key={film.id}>
                <Link to={conceptRoute(film.id)}>
                  <span className="concept-film-index-number">{film.number}</span>
                  <span className="concept-film-index-name">{film.node.title}</span>
                  <span className="concept-film-index-level">{film.node.source.claimLevel}</span>
                </Link>
              </li>
            ))}
          </ol>
        </nav>
      </section>

      {/* Series: each stream's title and description side by side, then its episodes two across */}
      <section
        id="channel-streams"
        aria-labelledby="channel-streams-heading"
        className="films-section"
      >
        <div className="films-section-head films-section-head--split">
          <div>
            <p className="dot-label">On YouTube</p>
            <h2 id="channel-streams-heading" className="films-section-title">
              Series on {filmsData.channelHandle}
            </h2>
          </div>
          <div className="films-section-aside">
            <p>{filmsData.seriesNote}</p>
            <a
              href={filmsData.channelUrl}
              target="_blank"
              rel="noreferrer"
              className="films-text-link"
            >
              <span>Open the channel</span>
              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="films-streams">
          {filmsData.streams.map((stream) => (
            <div key={stream.id} className="films-stream">
              <div className="films-stream-intro">
                <div>
                  <p className="dot-label">{stream.number}</p>
                  <h3 className="films-stream-title">{stream.title}</h3>
                </div>
                <p className="films-stream-description">{stream.description}</p>
              </div>

              <ul
                className="films-episodes"
                data-layout={stream.episodes.length % 2 === 1 ? "lead" : "pairs"}
                aria-label={stream.title}
              >
                {stream.episodes.map((episode) => {
                  const conceptFilm = findConceptFilm(episode.conceptFilmId);
                  const episodeYoutubeUrl = "youtubeUrl" in episode && typeof episode.youtubeUrl === "string" ? episode.youtubeUrl.trim() : "";
                  return (
                    <li key={episode.id} className="films-episode">
                      <div className="films-episode-art">
                        <FilmEpisodeArtwork variant={episode.artwork} />
                      </div>

                      <div className="films-episode-body">
                        <p className="films-episode-code">{episode.code}</p>
                        <h4 className="films-episode-title">{episode.title}</h4>
                        <p className="films-episode-subtitle">{episode.subtitle}</p>
                        <div className="films-episode-actions">
                          <Link
                            to={episode.readingTo}
                            className="films-text-link films-text-link--accent"
                          >
                            <span>{episode.readingLabel}</span>
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                          {conceptFilm && (
                            <Link to={conceptRoute(conceptFilm.id)} className="films-text-link">
                              <Play className="h-3 w-3 fill-current" aria-hidden="true" />
                              <span>Watch the film: {conceptFilm.node.title}</span>
                            </Link>
                          )}
                          {episodeYoutubeUrl && (
                            <a
                              href={episodeYoutubeUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="films-text-link"
                            >
                              <span>Watch on YouTube</span>
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </a>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>

        {/* Law 3: Finite completion boundary */}
        <p className="films-completion-note">{filmsData.completionNote}</p>
      </section>

      {/* Single-Focus Navigation (P3) */}
      <div className="films-continue">
        <FocusNav
          label="Continue inquiry"
          primary={{
            label: "Read Book One",
            to: "/book/digital-organism-theory",
          }}
          secondary={[
            { label: "Concepts", to: CONCEPTS_ROUTE },
            { label: "The American Millennial Manifesto", to: "/amm" },
            { label: "Open Questions", to: "/applied" },
          ]}
        />
      </div>
    </PageShell>
  );
}
