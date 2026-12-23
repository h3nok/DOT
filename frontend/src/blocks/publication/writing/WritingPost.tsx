import { ESSAY_FORMAT_LABELS } from "../../../content/essays/essays";
import { useMemo, type ReactNode } from "react";
import { Piece } from "../../../attention-os/piece";
import { ReadingViews } from "../../../attention-os/reading";
import { author } from "../../../content/author";
import type { WritingDraft } from "../../../services/OrchestratorWritingService";
import { wordStats } from "../writer/proseLens";
import { imageMap } from "./manuscriptMedia";


/** Studio writing on the shared piece shell: the private preview and the published page are one. */
export function WritingPost({ draft, facts = [], address, before, children }: {
  draft: WritingDraft;
  /** Date and edition, around the reading time the text itself gives. */
  facts?: readonly ReactNode[];
  address?: string;
  before?: ReactNode;
  children?: ReactNode;
}) {
  const cover = draft.presentation?.cover;
  const banner = cover && draft.assets?.find(asset => asset.path === cover.path);
  const images = useMemo(() => imageMap(draft.assets), [draft.assets]);
  const minutes = useMemo(() => wordStats(draft.body).readingMinutes, [draft.body]);
  const format = ESSAY_FORMAT_LABELS[draft.presentation?.format ?? "essay"];
  const [date, ...rest] = facts;
  return <Piece
    before={before}
    kicker={draft.presentation?.series ? <>{format}<span aria-hidden="true"> · </span><span>{draft.presentation.series}</span></> : format}
    title={draft.title || "Untitled draft"}
    standfirst={draft.summary}
    author={{ name: author.name, to: "/about" }}
    facts={[date, draft.body.trim() ? `${minutes} min read` : null, ...rest]}
    cover={cover && banner ? { src: banner.src, width: banner.width, height: banner.height, alt: cover.alt, caption: cover.caption } : null}
    text={<ReadingViews title={draft.title} content={draft.body} images={images} restrictImages />}
    address={address}
    end={`End of ${format.toLowerCase()}`}
    ending={children}
  />;
}
