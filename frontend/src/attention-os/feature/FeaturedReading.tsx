import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { FocusNav, type FocusAction } from "../focus-nav/FocusNav";
import "./featured-reading.css";

export interface FeaturedReadingProps {
  /** Labels the card and the section that holds it. */
  headingId: string;
  /** What the piece is to the reader now, e.g. "Latest letter". */
  eyebrow: string;
  series?: string;
  title: string;
  summary: string;
  /** The piece's own date: ISO for machines, words for readers. */
  date?: { iso: string; label: string };
  /** A plain fact about the piece, such as its reading time or version. */
  note?: string | null;
  href: string;
  /** The one way in, e.g. "Read the letter". */
  action: string;
  /** A quiet alternative, such as the whole archive. */
  more?: FocusAction;
  cover?: { src: string; alt: string; caption?: string; width: number; height: number };
  onDismiss?: () => void;
  /** A compact card within a page, or one screen of its own with the artwork leading. */
  size?: "card" | "screen";
}

/** A finite invitation to read one released piece (P3, L2, L7, L10). */
export function FeaturedReading({ headingId, eyebrow, series, title, summary, date, note, href, action, more, cover, onDismiss, size = "card" }: FeaturedReadingProps) {
  const meta = [date && <time key="date" dateTime={date.iso}>{date.label}</time>, note && <span key="note">{note}</span>].filter(Boolean);
  return (
    <article className="featured-reading" data-size={size} data-cover={cover ? "" : undefined} aria-labelledby={headingId}>
      <header className="featured-reading__header">
        <p className="featured-reading__eyebrow">
          <span className="dot-label">{eyebrow}</span>
          {series && <span className="featured-reading__series">{series}</span>}
        </p>
        {onDismiss && <button type="button" className="featured-reading__dismiss" aria-label="Dismiss writing card" onClick={onDismiss}>
          <X aria-hidden="true" />
        </button>}
      </header>
      <div className="featured-reading__text">
        <h2 id={headingId} className="featured-reading__title"><Link to={href}>{title}</Link></h2>
        {summary && <p className="featured-reading__summary">{summary}</p>}
        {meta.length > 0 && <p className="featured-reading__meta">{meta.flatMap((item, index) => index ? [<span key={`sep-${index}`} aria-hidden="true"> · </span>, item] : [item])}</p>}
        <FocusNav
          className="featured-reading__actions"
          label={`${action}: ${title}`}
          primary={{ to: href, label: action }}
          secondary={more ? [more] : []}
        />
      </div>
      {cover && (
        <figure className="featured-reading__cover">
          <img src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} loading="lazy" decoding="async" />
          {cover.caption && <figcaption>{cover.caption}</figcaption>}
        </figure>
      )}
    </article>
  );
}
