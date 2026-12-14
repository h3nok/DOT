import { bookCoverAsset, type BookCoverAsset, type DotBookOneManifest } from "../../content/publications/dotBookOne";
import { NucleusMark } from "../../dot/NucleusMark";
import "./book-cover-artwork.css";

interface BookOneCoverProps {
  manifest?: {
    project: Pick<DotBookOneManifest["project"], "series_title" | "title" | "subtitle" | "author">;
    release: Pick<DotBookOneManifest["release"], "label" | "version">;
    cover?: BookCoverAsset;
  };
  /** Resolved artwork for a local proof; published covers resolve from their edition. */
  artwork?: BookCoverAsset;
  className?: string;
}

const RELEASED_COVER = {
  seriesTitle: "Digital Organism Theory",
  title: "Consciousness: A Digital Organism",
  subtitle: "Foundations, Agency, and Research",
  author: "Henok Ghebrechristos",
  edition: "Digital edition",
  version: 5,
} as const;

const RELEASED_COVER_ARTWORK = bookCoverAsset({
  cover: {
    src: "cover/cover-v5-release-web.webp",
    width: 600,
    height: 900,
    alt: "Cover of Consciousness: A Digital Organism, Book One, by Henok Ghebrechristos. The theory diagram places T × E, explicitly labelled Speculation, outside Big C, the proposed conscious process. RF₀ and Little c are both within Big C. Little c is outside RF₀ and receives its Reality Stream. The living Avatar embodies Little c in RF₀. Version 5.",
  },
});

/**
 * The canonical Book One cover.
 *
 * The graphic is intentionally native geometry rather than a raster image: the
 * field and the shared nucleus mark stay legible at thumbnail and full-cover
 * scale. The branded edition keeps its ink-and-jade jacket in either reading
 * theme; the cover mark is still, like its Word/PDF counterpart.
 */
export default function BookOneCover({
  manifest,
  artwork,
  className = "",
}: BookOneCoverProps) {
  const image = artwork ?? (manifest ? bookCoverAsset(manifest) : RELEASED_COVER_ARTWORK);
  if (image) {
    return (
      <figure className={`book-one-cover book-one-cover--illustrated ${className}`}>
        <img
          src={image.src}
          width={image.width}
          height={image.height}
          alt={image.alt}
          decoding="async"
          fetchPriority="high"
        />
      </figure>
    );
  }
  const cover = manifest
    ? {
        seriesTitle: manifest.project.series_title,
        title: manifest.project.title,
        subtitle: manifest.project.subtitle,
        author: manifest.project.author,
        edition: manifest.release.label,
        version: manifest.release.version,
      }
    : RELEASED_COVER;
  const [titleLead, ...titleRemainder] = cover.title.split(":");
  const hasTitleLead = titleRemainder.length > 0;
  const titleBody = hasTitleLead ? titleRemainder.join(":").trim() : cover.title;

  return (
    <figure
      className={`book-one-cover ${className}`}
      aria-label={`${cover.title}, ${cover.seriesTitle} Book One, by ${cover.author}`}
    >
      <svg
        viewBox="0 0 420 600"
        preserveAspectRatio="none"
        className="book-one-cover-substrate"
        aria-hidden="true"
      >
        <g className="book-one-cover-traces">
          <circle cx="420" cy="300" r="210" />
          <circle cx="420" cy="300" r="330" />
        </g>
      </svg>

      <span className="book-one-cover-scan" aria-hidden="true" />
      <span className="book-one-cover-spine" aria-hidden="true" />

      <div className="book-one-cover-content">
        <header className="book-one-cover-header">
          <span>{cover.seriesTitle}</span>
          <span>Book / 01</span>
        </header>

        <div className="book-one-cover-title-lockup">
          <span className="book-one-cover-kicker">
            {hasTitleLead ? `${titleLead}:` : cover.seriesTitle}
          </span>
          <span className="book-one-cover-title">{titleBody}</span>
        </div>

        <div className="book-one-cover-organism" aria-hidden="true">
          <div className="book-one-cover-mark">
            <NucleusMark size="100%" reducedMotion />
          </div>
          <span>state persists through change</span>
        </div>

        <footer className="book-one-cover-footer">
          <p>{cover.subtitle}</p>
          <div>
            <strong>{cover.author}</strong>
            <span>{cover.edition} · v{cover.version}</span>
          </div>
        </footer>
      </div>
    </figure>
  );
}
