import { useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router-dom";

import AMM from "../../content/amm.json";
import { fetchEssayIndex, fetchEssayText, type EssaySummary } from "../../content/essays/essays";
import { PageHeader, PageShell } from "../../shared/PageShell";
import { AmmShell } from "../amm/AmmIdentity";
import { WritingPost } from "../publication/writing/WritingPost";
import MARKS from "./readingPreviewMarks.json";

const DEFAULT_SLUG = "amm-book-chapter-one-the-leech";
const proposed: Readonly<Record<string, string[]>> = MARKS;

/** The proposed marks, laid over a piece as it is read here. The manuscript file is not changed. */
function withProposedMarks(text: string, lines: readonly string[]): string {
  return lines.reduce((marked, line) => {
    const words = marked.includes(`**${line}**`) ? `**${line}**` : line;
    return marked.replace(words, () => `==${line}==`);
  }, text);
}

/** Development only, /_preview/reading: a released piece with proposed key lines, to try the three ways of reading it. */
export default function ReadingPreview() {
  const { slug = DEFAULT_SLUG } = useParams();
  const [piece, setPiece] = useState<{ essay: EssaySummary; text: string } | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setPiece(null);
    setFailed(false);
    Promise.all([fetchEssayIndex(controller.signal, true), fetchEssayText(slug, controller.signal, true)])
      .then(([essays, text]) => {
        const essay = essays.find((candidate) => candidate.slug === slug);
        if (essay && text !== null) setPiece({ essay, text });
        else setFailed(true);
      })
      .catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [slug]);
  const draft = useMemo(() => piece && {
    title: piece.essay.title,
    summary: piece.essay.summary,
    body: withProposedMarks(piece.text, proposed[slug] ?? []),
    presentation: { format: piece.essay.format ?? "essay" as const, series: piece.essay.series ?? "", cover: null, levels: [], concepts: [] },
  }, [piece, slug]);

  const body = (
    <div className="book-surface mx-auto max-w-6xl">
      <aside className="post-preview-note"><strong>Local preview</strong><span>The key lines here are proposed, not the author’s. The piece itself is unchanged.</span><Link to="/_preview/essays">All local posts</Link></aside>
      {failed && <p role="alert">That piece could not be read.</p>}
      {draft && <WritingPost draft={draft} edition="Proposed key lines"><p className="dot-label mt-10">End of piece</p></WritingPost>}
    </div>
  );
  return piece?.essay.series === AMM.series ? <AmmShell reading>{body}</AmmShell> : <PageShell header={<PageHeader backTo="/blog" backLabel="Blog" />}>{body}</PageShell>;
}
