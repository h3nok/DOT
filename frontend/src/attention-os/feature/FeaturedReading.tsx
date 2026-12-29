import { useRef } from "react";
import { X } from "lucide-react";
import { Link } from "react-router-dom";
import { FocusNav, type FocusAction } from "../focus-nav/FocusNav";
import { useReveal } from "../motion";
import "./featured-reading.css";
import { DotIconButton } from "../../shared/DotButton";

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
  // On a screen of its own the piece arrives as any other screen does. A card is simply there.
  const article = useRef<HTMLElement>(null);
  useReveal(article);
  const arrives = size === "screen" ? "" : undefined;
  return (
    <article ref={article} className="featured-reading" data-size={size} data-cover={cover ? "" : undefined} aria-labelledby={headingId}>
      <header className="featured-reading__header" data-reveal={arrives} data-reveal-screen={arrives}>
        <p className="featured-reading__eyebrow">
          <span className="dot-label">{eyebrow}</span>
          {series && <span className="featured-reading__series">{series}</span>}
        </p>
        {onDismiss && <DotIconButton label="Dismiss writing card" icon={<X />} className="featured-reading__dismiss" onClick={onDismiss} />}
      </header>
      <div className="featured-reading__text" data-reveal={arrives} data-reveal-cascade={arrives} data-reveal-screen={arrives}>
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
        <figure className="featured-reading__cover" data-reveal={arrives} data-reveal-screen={arrives}>
          <img src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} loading="lazy" decoding="async" />
          {cover.caption && <figcaption>{cover.caption}</figcaption>}
        </figure>
      )}
    </article>
  );
}
