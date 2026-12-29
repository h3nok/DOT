import { useEffect, useMemo, useState } from "react";
import { Helmet } from "react-helmet-async";
import { Link, Navigate, useLocation, useParams } from "react-router-dom";
import { ArrowRight, ArrowUpRight } from "lucide-react";

import {
  activeChapterAt,
  CinemaPlayer,
  parseWebVtt,
  type CinemaSeekRequest,
  type VttCue,
} from "../../attention-os/cinema";
import { CinemaEmblem } from "../../attention-os/cinema/CinemaPlayer";
import { FocusNav } from "../../attention-os/focus-nav/FocusNav";
import { ShareMenu } from "../../attention-os/share";
import { author } from "../../content/author";
import {
  CINEMA_FILMS,
  cinemaRoute,
  findCinemaFilm,
} from "../../content/cinema/catalog";
import { pageUrl } from "../../content/pageUrl";
import { AppearanceControl } from "../../organism/AppearanceControl";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { SiteColophon } from "../../shared/SiteColophon";
import { formatDuration, formatTimecode } from "./filmTime";
import "./films.css";
import "./cinema-screening.css";

function parseInitialSeek(
  search: string,
  chapters: readonly { id: string; start: number }[],
): number | null {
  const params = new URLSearchParams(search);
  const chapterId = params.get("chapter");
  if (chapterId) {
    const match = chapters.find((ch) => ch.id === chapterId);
    if (match) return match.start;
  }
  const rawT = params.get("t");
  if (rawT) {
    const seconds = Number.parseFloat(rawT);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds;
  }
  return null;
}

/**
 * Sovereign screening room for a single film (`/films/:slug`, ADR-0070):
 * the film is the page, accompanied by interactive chapters, cited sources,
 * and a timestamp-synced transcript.
 */
export default function CinemaScreeningPage() {
  const { slug } = useParams<{ slug: string }>();
  const { search } = useLocation();
  const film = findCinemaFilm(slug);

  const [currentTime, setCurrentTime] = useState(0);
  const [seekRequest, setSeekRequest] = useState<CinemaSeekRequest | null>(null);
  const [cues, setCues] = useState<VttCue[]>([]);
  const [wideStage, setWideStage] = useState(false);

  useEffect(() => {
    if (!film) return;
    document.title = `${film.title} — ${author.name}`;
    setCurrentTime(0);
    const initialSeconds = parseInitialSeek(search, film.chapters);
    if (initialSeconds !== null && initialSeconds > 0) {
      setSeekRequest({
        seconds: initialSeconds,
        nonce: Date.now(),
        autoplay: false,
      });
    } else {
      setSeekRequest(null);
    }
  }, [film, search]);

  useEffect(() => {
    if (!film?.captionsUrl) {
      setCues([]);
      return;
    }
    let cancelled = false;
    fetch(film.captionsUrl)
      .then((res) => (res.ok ? res.text() : ""))
      .then((text) => {
        if (!cancelled && text) {
          setCues(parseWebVtt(text));
        }
      })
      .catch(() => {
        if (!cancelled) setCues([]);
      });
    return () => {
      cancelled = true;
    };
  }, [film?.captionsUrl]);

  const activeChapter = useMemo(
    () => (film ? activeChapterAt(film.chapters, currentTime) : null),
    [film, currentTime],
  );

  if (!film) {
    return <Navigate to="/academy/films" replace />;
  }

  const primaryNext =
    film.nextActions.find((item) => item.primary) ?? film.nextActions[0];
  const secondaryNext = film.nextActions.filter((item) => item !== primaryNext);
  const otherFilms = CINEMA_FILMS.filter((item) => item.slug !== film.slug);

  const jumpTo = (seconds: number, chapterId?: string) => {
    setSeekRequest({
      seconds,
      nonce: Date.now(),
      autoplay: true,
    });
    if (typeof window !== "undefined") {
      const url = new URL(window.location.href);
      if (chapterId) {
        url.searchParams.set("chapter", chapterId);
        url.searchParams.delete("t");
      } else {
        url.searchParams.set("t", String(Math.floor(seconds)));
        url.searchParams.delete("chapter");
      }
      window.history.replaceState(null, "", `${url.pathname}${url.search}`);
    }
  };

  return (
    <PageShell
      wide
      className="cinema-screening-page"
      header={<PageHeader controls={<AppearanceControl placement="inline" />} />}
      footer={<SiteColophon variant="personal" />}
    >
      <Helmet>
        <title>{`${film.title} — ${author.name}`}</title>
        <meta name="description" content={film.description} />
        <meta property="og:title" content={`${film.title} — ${author.name}`} />
        <meta property="og:description" content={film.description} />
        <meta property="og:image" content={`https://dotheory.org${film.posterUrl}`} />
        <meta property="og:image:alt" content={film.posterAlt} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:image" content={`https://dotheory.org${film.posterUrl}`} />
      </Helmet>

      <header className="cinema-screening-header">
        <div className="cinema-screening-meta">
          <p className="dot-label cinema-screening-kicker">
            <CinemaEmblem surface={film.surface} />
            <Link to="/academy/films" className="films-inline-link">
              Films
            </Link>
            <span aria-hidden="true"> · </span>
            <span>{film.kind}</span>
            <span aria-hidden="true"> · </span>
            <span>{formatDuration(film.durationSeconds)}</span>
            <span aria-hidden="true"> · </span>
            <span>
              By{" "}
              <Link to="/about" className="films-inline-link">
                {author.name}
              </Link>
            </span>
          </p>
          <ShareMenu
            piece={{
              url: pageUrl(cinemaRoute(film.slug)),
              title: `${film.title} — ${author.name}`,
            }}
          />
        </div>

        <h1 className="dot-page-heading cinema-screening-title">{film.title}</h1>
        <p className="cinema-screening-lead">{film.lead}</p>
        <p className="cinema-screening-description">{film.description}</p>

        {film.contentNote && (
          <p className="cinema-screening-note" role="note">
            <strong>Content note:</strong> {film.contentNote}
          </p>
        )}

        {film.companionLink && (
          <p className="cinema-screening-companion">
            <Link to={film.companionLink.to} className="films-text-link films-text-link--accent">
              <span>{film.companionLink.label}</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Link>
          </p>
        )}
      </header>

      <section aria-label="Screening stage" className="cinema-screening-stage">
        <CinemaPlayer
          film={film}
          seekRequest={seekRequest}
          onTimeUpdate={setCurrentTime}
          wide={wideStage}
          onToggleWide={() => setWideStage((prev) => !prev)}
        />
        <p className="cinema-screening-disclosure">{film.aiDisclosure}</p>
      </section>

      {film.chapters.length > 0 && (
        <section
          id="chapters"
          aria-labelledby="cinema-chapters-heading"
          className="cinema-screening-section"
        >
          <div className="cinema-screening-section-head">
            <p className="dot-label">Structure</p>
            <h2 id="cinema-chapters-heading" className="films-section-title">
              Chapters
            </h2>
          </div>

          <ol className="cinema-chapter-grid">
            {film.chapters.map((ch) => {
              const isCurrent = activeChapter?.chapter.id === ch.id;
              const chSpan = Math.max(1, ch.end - ch.start);
              const chProgress =
                currentTime <= ch.start
                  ? 0
                  : currentTime >= ch.end
                    ? 100
                    : ((currentTime - ch.start) / chSpan) * 100;
              return (
                <li key={ch.id}>
                  <button
                    type="button"
                    aria-current={isCurrent ? "step" : undefined}
                    className="cinema-chapter-btn"
                    onClick={() => jumpTo(ch.start, ch.id)}
                  >
                    <span className="cinema-chapter-top">
                      <span className="cinema-chapter-num">{ch.number}</span>
                      <span className="cinema-chapter-time">
                        {formatTimecode(ch.start)} · {formatDuration(chSpan)}
                      </span>
                    </span>
                    <span className="cinema-chapter-title">{ch.title}</span>
                    {ch.subtitle && (
                      <span className="cinema-chapter-subtitle">{ch.subtitle}</span>
                    )}
                    <span className="cinema-chapter-bar" aria-hidden="true">
                      <span
                        className="cinema-chapter-bar-fill"
                        style={{ width: `${chProgress}%` }}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {film.sources.length > 0 && (
        <section
          id="sources"
          aria-labelledby="cinema-sources-heading"
          className="cinema-screening-section"
        >
          <div className="cinema-screening-section-head">
            <p className="dot-label">Source ledger</p>
            <h2 id="cinema-sources-heading" className="films-section-title">
              Reading &amp; cited sources
            </h2>
          </div>

          <ul className="cinema-sources-list">
            {film.sources.map((source) => (
              <li key={source.href + source.label} className="cinema-source-item">
                {source.external ? (
                  <a
                    href={source.href}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="cinema-source-link"
                  >
                    <span className="cinema-source-label">
                      {source.label}
                      <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="cinema-source-detail">{source.detail}</span>
                  </a>
                ) : (
                  <Link to={source.href} className="cinema-source-link">
                    <span className="cinema-source-label">
                      {source.label}
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                    <span className="cinema-source-detail">{source.detail}</span>
                  </Link>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      {cues.length > 0 && (
        <section
          id="transcript"
          aria-labelledby="cinema-transcript-heading"
          className="cinema-screening-section"
        >
          <details className="cinema-transcript-details">
            <summary id="cinema-transcript-heading" className="cinema-transcript-summary">
              <span>Timed transcript ({cues.length} lines)</span>
              <span className="cinema-transcript-hint">Select any line to jump to that moment</span>
            </summary>

            <ol className="cinema-transcript-list">
              {cues.map((cue) => {
                const active =
                  currentTime >= cue.start && currentTime < cue.end + 0.1;
                return (
                  <li key={cue.index}>
                    <button
                      type="button"
                      data-active={active || undefined}
                      className="cinema-transcript-cue"
                      onClick={() => jumpTo(cue.start)}
                    >
                      <span className="cinema-transcript-time">
                        {formatTimecode(cue.start)}
                      </span>
                      <span className="cinema-transcript-text">{cue.text}</span>
                    </button>
                  </li>
                );
              })}
            </ol>
          </details>
        </section>
      )}

      {otherFilms.length > 0 && (
        <section
          aria-labelledby="cinema-more-heading"
          className="cinema-screening-section"
        >
          <div className="cinema-screening-section-head">
            <p className="dot-label">Catalogue</p>
            <h2 id="cinema-more-heading" className="films-section-title">
              Other films &amp; trailers
            </h2>
          </div>

          <ul className="cinema-catalogue-grid">
            {otherFilms.map((item) => (
              <li key={item.slug}>
                <Link to={cinemaRoute(item.slug)} className="cinema-catalogue-card">
                  <span className="cinema-catalogue-thumb" aria-hidden="true">
                    <img
                      src={item.posterUrl}
                      alt=""
                      width={item.width}
                      height={item.height}
                      loading="lazy"
                      decoding="async"
                      className="cinema-catalogue-img"
                    />
                    <span className="cinema-catalogue-duration">
                      {formatDuration(item.durationSeconds)}
                    </span>
                  </span>
                  <span className="cinema-catalogue-meta">
                    <CinemaEmblem surface={item.surface} />
                    <span>{item.kind}</span>
                  </span>
                  <span className="cinema-catalogue-title">{item.title}</span>
                  <span className="cinema-catalogue-lead">{item.lead}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {primaryNext && (
        <div className="films-continue">
          <FocusNav
            label="Continue inquiry"
            primary={{
              label: primaryNext.label,
              to: primaryNext.to,
            }}
            secondary={secondaryNext.map((item) => ({
              label: item.label,
              to: item.to,
            }))}
          />
        </div>
      )}
    </PageShell>
  );
}
