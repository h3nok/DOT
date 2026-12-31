import { useEffect, useRef, useState } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, ChevronRight, PenLine } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";

import { author } from "../../content/author";
import BLOG_RELEASED from "../../content/blog.json";
import newsletter from "../../content/newsletter.json";
import amm from "../../content/amm.json";
import ammMedia from "../../content/amm-media.json";
import { formatEssayDate } from "../../content/essays/essays";
import { fetchWritingIndex, type WritingEntry } from "./writingIndex";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { SiteColophon } from "../../shared/SiteColophon";
import { TextLink } from "../../shared/design-system/Editorial";
import { AppearanceControl } from "../../organism/AppearanceControl";
import { DOT_BOOK_ONE_ROUTE } from "../../content/publications/dotBookOne";
import BookOneCover from "../publication/BookOneCover";
import { BlogReadingLinks } from "./BlogReadingLinks";
import { AmmMark } from "../amm/AmmMark";
import "./blog.css";
import { useDotCopy } from "../../content/editable/useDotCopy";
import { DotButton } from "../../shared/DotButton";

const PAGE_SIZE = 10;

type Post = WritingEntry;

type BlogState = { status: "loading" } | { status: "ready"; posts: Post[]; unavailable: string[] };

function postHouse(post: Post): "amm" | "dot" {
  if (
    post.label === amm.series ||
    post.label === amm.title ||
    post.href.startsWith("/amm") ||
    post.href.includes("/amm-") ||
    post.key.includes(":amm-")
  ) {
    return "amm";
  }
  return "dot";
}

/**
 * The author's chronological archive (L2, L3): essays released
 * as files and writing released from the Studio, newest first, in finite pages.
 */
export default function BlogPage() {
  const blog = useDotCopy("blog", BLOG_RELEASED);
  const [state, setState] = useState<BlogState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);
  const [params] = useSearchParams();
  const requestedPage = params.get("page") ?? "1";
  const requested = Number(requestedPage);
  const archiveHeading = useRef<HTMLHeadingElement>(null);
  const previousPage = useRef(requestedPage);

  useEffect(() => {
    if (previousPage.current === requestedPage) return;
    previousPage.current = requestedPage;
    archiveHeading.current?.focus({ preventScroll: true });
    archiveHeading.current?.scrollIntoView({ block: "start", behavior: "instant" });
  }, [requestedPage]);

  useEffect(() => {
    document.title = `${blog.title} — ${author.name}`;
  }, [blog.title]);

  useEffect(() => {
    const controller = new AbortController();
    setState({ status: "loading" });
    void fetchWritingIndex(controller.signal).then(({ entries, unavailable }) => {
      if (!controller.signal.aborted) setState({ status: "ready", posts: entries, unavailable });
    });
    return () => controller.abort();
  }, [attempt]);

  const pages = state.status === "ready" ? Math.max(1, Math.ceil(state.posts.length / PAGE_SIZE)) : 1;
  const page = Number.isInteger(requested) && requested >= 1 && requested <= pages ? requested : 1;
  const shown = state.status === "ready" ? state.posts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE) : [];
  const bookDescription =
    blog.paths.find((path) => path.id === "inquiry")?.description ??
    "Digital Organism Theory, reflection, and the patterns that shape how we see and act.";

  return (
    <PageShell
      className="blog-page"
      header={<PageHeader controls={<AppearanceControl placement="inline" />} />}
      footer={<SiteColophon variant="personal" />}
    >
      <header className="blog-masthead">
        <div className="blog-masthead-line">
          <p className="dot-label">{blog.title}</p>
          <p className="blog-byline">
            By <Link to="/about" className="blog-author-link">{author.name}</Link>
          </p>
        </div>
        <div className="blog-hero">
          <h1 className="dot-page-heading blog-title">
            {blog.heading.map((line, index) => (
              <span key={line}>{index > 0 ? " " : ""}{line}</span>
            ))}
          </h1>
          <div className="blog-hero-note">
            <p className="blog-description">{blog.description}</p>
            <DotButton variant="quiet" href="#latest-writing" label="Latest writing" endIcon={<ArrowDown />} />
          </div>
        </div>
      </header>

      <div id="start-reading" className="blog-bookshelf">
        <section
          aria-labelledby="blog-book-title"
          data-house="dot"
          className="blog-plate blog-feature blog-book"
        >
          <Link
            to={DOT_BOOK_ONE_ROUTE}
            className="blog-feature-art blog-book-art"
            aria-label="Open Book One: Consciousness, A Digital Organism"
          >
            <BookOneCover />
          </Link>
          <div className="blog-feature-copy">
            <p className="dot-label blog-feature-kicker">
              <span className="blog-world-node" aria-hidden="true" />
              Book One · Free to read
            </p>
            <h2 id="blog-book-title" className="dot-section-heading">
              Consciousness: A Digital Organism
            </h2>
            <p className="blog-feature-summary">{bookDescription}</p>
          </div>
          <div className="blog-feature-footer">
            <TextLink to={DOT_BOOK_ONE_ROUTE} icon={<ArrowRight />}>
              Read Book One
            </TextLink>
            <details className="blog-feature-details">
              <summary>
                <ChevronRight className="blog-disclosure-chevron" aria-hidden="true" />
                <span>Start with a passage</span>
              </summary>
              <div className="blog-feature-details-body">
                <p className="dot-label">{blog.startingPoint.label}</p>
                <p className="blog-passage-title">{blog.startingPoint.title}</p>
                <TextLink to={blog.startingPoint.to} icon={<ArrowRight />}>
                  {blog.startingPoint.linkLabel}
                </TextLink>
              </div>
            </details>
          </div>
        </section>

        <section
          aria-labelledby="manifesto-title"
          data-house="amm"
          className="blog-plate blog-feature blog-series"
        >
          <Link
            to="/amm"
            className="blog-feature-art blog-series-art"
            aria-label={`Open ${newsletter.title}`}
          >
            <picture>
              {ammMedia.illustration.sources.map((source) => (
                <source
                  key={source.type}
                  type={source.type}
                  srcSet={source.srcset}
                  sizes="(min-width: 1200px) 480px, (min-width: 720px) 46vw, 100vw"
                />
              ))}
              <img
                src={ammMedia.illustration.fallback}
                alt={amm.artwork.alt}
                width={ammMedia.illustration.width}
                height={ammMedia.illustration.height}
                decoding="async"
              />
            </picture>
          </Link>
          <div className="blog-feature-copy">
            <p className="dot-label blog-feature-kicker blog-publication-brand">
              <AmmMark />
              AMM · Independent publication
            </p>
            <h2 id="manifesto-title" className="dot-section-heading">
              {newsletter.title}
            </h2>
            <p className="blog-feature-summary">{blog.seriesDescription}</p>
          </div>
          <div className="blog-feature-footer">
            <TextLink to="/amm" icon={<ArrowRight />}>
              Explore AMM
            </TextLink>
            {newsletter.editions.length > 0 && (
              <details className="blog-feature-details">
                <summary>
                  <ChevronRight className="blog-disclosure-chevron" aria-hidden="true" />
                  <span>Read a letter</span>
                </summary>
                <div className="blog-feature-details-body">
                  <ul aria-label="Letters on LinkedIn" className="blog-series-letters">
                    {newsletter.editions.map((edition) => (
                      <li key={edition.url}>
                        <a href={edition.url} rel="noreferrer">
                          <span>{edition.title}</span>
                          <ArrowUpRight aria-hidden="true" />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              </details>
            )}
          </div>
        </section>
      </div>

      <section className="blog-archive" aria-labelledby="latest-writing">
        <header className="blog-section-heading">
          <h2 id="latest-writing" ref={archiveHeading} tabIndex={-1} className="dot-label">
            Latest writing
          </h2>
          <span className="blog-order">Newest first</span>
        </header>

        {state.status === "loading" && (
          <div className="blog-plate blog-state" data-house="dot">
            <p role="status">Loading the writing…</p>
          </div>
        )}

        {state.status === "ready" && state.unavailable.length > 0 && (
          <div className="blog-plate blog-state blog-state-error" data-house="dot">
            <p role="alert">Some writing could not be loaded.</p>
            <DotButton variant="quiet" onClick={() => setAttempt((value) => value + 1)} label="Try again" />
          </div>
        )}

        {state.status === "ready" && state.posts.length === 0 && state.unavailable.length === 0 && (
          <div className="blog-plate blog-state blog-state-empty" data-house="dot">
            <div className="blog-empty-art" aria-hidden="true">
              <span />
              <span />
              <PenLine />
            </div>
            <div>
              <p className="blog-state-title">{blog.emptyTitle}</p>
              <p>{blog.emptyDescription}</p>
            </div>
          </div>
        )}

        {shown.length > 0 && (
          <ol aria-label="Posts, newest first" className="blog-posts">
            {shown.map((post) => {
              const house = postHouse(post);
              return (
                <li key={post.key}>
                  <article>
                    <Link
                      to={post.href}
                      data-house={house}
                      data-has-cover={post.cover ? "true" : undefined}
                      className="blog-plate blog-post"
                      aria-labelledby={`blog-${post.key}`}
                    >
                      <div className="blog-post-rail">
                        <time dateTime={post.date} className="blog-post-date">
                          {formatEssayDate(post.date)}
                        </time>
                        {post.label && (
                          <span className="blog-post-series">
                            <span className="blog-world-node" aria-hidden="true" />
                            <span>{post.label}</span>
                          </span>
                        )}
                        {post.note && <span className="blog-post-note">{post.note}</span>}
                      </div>

                      <div className="blog-post-copy">
                        <div className="blog-post-heading-row">
                          <h3 id={`blog-${post.key}`} className="dot-section-heading blog-post-title">
                            {post.title}
                          </h3>
                          {!post.cover && (
                            <ArrowRight className="blog-post-arrow" aria-hidden="true" />
                          )}
                        </div>
                        {post.summary && <p className="blog-post-summary">{post.summary}</p>}
                      </div>

                      {post.cover && (
                        <div className="blog-post-art">
                          <img
                            src={post.cover.src}
                            alt=""
                            width={post.cover.width}
                            height={post.cover.height}
                            loading="lazy"
                            decoding="async"
                          />
                        </div>
                      )}
                    </Link>
                  </article>
                </li>
              );
            })}
          </ol>
        )}

        {state.status === "ready" && pages > 1 && (
          <nav aria-label="Blog pages" className="blog-pagination">
            {page > 1 ? (
              <Link to={`/blog?page=${page - 1}`} className="blog-page-link">
                Newer posts
              </Link>
            ) : (
              <span />
            )}
            <span className="blog-page-status">Page {page} of {pages}</span>
            {page < pages ? (
              <Link to={`/blog?page=${page + 1}`} className="blog-page-link">
                Older posts
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}

        {state.status === "ready" && state.unavailable.length === 0 && page === pages && state.posts.length > 0 && (
          <p className="blog-completion">End of list.</p>
        )}
      </section>

      <BlogReadingLinks />
    </PageShell>
  );
}
