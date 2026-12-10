import { useRef } from "react";
import { Link } from "react-router-dom";
import { FocusNav, type FocusAction } from "../focus-nav/FocusNav";
import { useReveal } from "../motion";
import "./featured-reading.css";

export interface FeaturedReadingProps {
  /** Labels the article, and the screen that holds it. */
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
}

/**
 * Attention OS · Featured reading (P3). One piece of writing offered whole on one screen: what it
 * is, when it was written, its own summary and one way in. The piece is chosen by its author or by
 * its date, never by a measure of attention, and it carries no counts and no urgency (L2, L5, L6).
 * Without a cover it is set as type alone, large enough to hold the screen.
 */
export function FeaturedReading({ headingId, eyebrow, series, title, summary, date, note, href, action, more, cover }: FeaturedReadingProps) {
  const root = useRef<HTMLElement>(null);
  useReveal(root);
  const meta = [date && <time key="date" dateTime={date.iso}>{date.label}</time>, note && <span key="note">{note}</span>].filter(Boolean);
  return (
    <article ref={root} className="featured-reading" data-cover={cover ? "" : undefined} aria-labelledby={headingId}>
      {cover && (
        <figure className="featured-reading__cover" data-reveal>
          <img src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} loading="lazy" decoding="async" />
          {cover.caption && <figcaption>{cover.caption}</figcaption>}
        </figure>
      )}
      <div className="featured-reading__text" data-reveal data-reveal-cascade>
        <p className="featured-reading__eyebrow">
          <span className="dot-label">{eyebrow}</span>
          {series && <span className="featured-reading__series">{series}</span>}
        </p>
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
    </article>
  );
}
