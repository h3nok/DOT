import { Fragment, type ReactNode } from "react";
import { Link } from "react-router-dom";

import { PassageSharing, ShareMenu, SharedPiece } from "../share";
import { SaveToShelf } from "../shelf";
import "./piece.css";

export interface PieceCover { src: string; alt: string; width: number; height: number; caption?: string | null }

/**
 * The page every published piece stands on: what it is, its title, who wrote it and when, its
 * artwork, its text at the reader's measure, and a clear end (L2). Essays, letters, case studies
 * and chapters differ only in what they put in these places, so they cannot drift apart.
 *
 * With `address`, a reader can pass on the piece from its byline, from its end, or from any
 * passage. Without it, as in a private preview, the page offers no sharing at all.
 */
export function Piece({ before, kicker, title, standfirst, author, facts, note, cover, text, address, end, ending }: {
  /** Above the heading: the piece's place in a series. */
  before?: ReactNode;
  kicker: ReactNode;
  title: string;
  standfirst?: string | null;
  author: { name: string; to: string };
  /** Date, reading time, edition: short facts, in that order. Empty ones are left out. */
  facts: readonly ReactNode[];
  /** Under the byline: claim levels, a revision date. */
  note?: ReactNode;
  cover?: PieceCover | null;
  text: ReactNode;
  /** The public address to pass on. */
  address?: string;
  /** What the last line says, such as "End of letter". */
  end: string;
  /** What follows the end: the way onward, sources, a way to respond. */
  ending?: ReactNode;
}) {
  const shown = facts.filter((fact) => fact !== null && fact !== undefined && fact !== false && fact !== "");
  return (
    <SharedPiece.Provider value={address ? { url: address, title, author: author.name } : null}>
      <article className="post-article">
        {before}
        <header className="post-heading">
          <p className="dot-label post-kicker">{kicker}</p>
          <h1 className="post-title">{title}</h1>
          {standfirst && <p className="post-summary">{standfirst}</p>}
          <div className="post-byline">
            <Link to={author.to}>{author.name}</Link>
            {shown.length > 0 && <span className="post-facts">{shown.map((fact, index) => <Fragment key={index}>{index > 0 && " · "}{fact}</Fragment>)}</span>}
            <SaveToShelf />
            <ShareMenu />
          </div>
          {note}
        </header>
        {cover && (
          <figure className="post-cover">
            <img src={cover.src} alt={cover.alt} width={cover.width} height={cover.height} fetchPriority="high" decoding="async" />
            {cover.caption && <figcaption>{cover.caption}</figcaption>}
          </figure>
        )}
        <div className="post-reading-column">
          <PassageSharing>{text}</PassageSharing>
          <footer className="post-ending">
            <div className="post-end"><p className="dot-label">{end}</p><ShareMenu /></div>
            {ending}
          </footer>
        </div>
      </article>
    </SharedPiece.Provider>
  );
}
