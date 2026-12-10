import { FeaturedReading } from "../../../attention-os/feature";
import HOME_RELEASED from "../../../content/home.json";
import { ESSAY_FORMAT_LABELS, formatEssayDate } from "../../../content/essays/essays";
import { useDotCopy } from "../../../content/editable/useDotCopy";
import { formatWord, type WritingEntry } from "../../blog/writingIndex";

/**
 * One screen for the author's current writing, directly after the hero: the piece they chose to
 * feature, or their newest. It names the piece and offers one way in; the archive is a quiet
 * alternative (ADR-0044, ADR-0063). Without a piece yet (the index is still loading) it holds its
 * screen empty and busy, so the screens after it do not move when the piece arrives.
 */
export function HomeLatestWriting({ entry, pinned = false }: { entry?: WritingEntry; pinned?: boolean }) {
  const WRITING = useDotCopy("home", HOME_RELEASED).writing;
  if (!entry) return <section id="latest-writing" className="home-environment" aria-busy="true" />;
  const kind = formatWord(entry);
  return (
    <section id="latest-writing" className="home-environment" aria-labelledby="latest-writing-title">
      <div className="dot-page-container dot-page-wide">
        <FeaturedReading
          headingId="latest-writing-title"
          eyebrow={`${pinned ? WRITING.featured : WRITING.latest} ${kind}`}
          series={entry.label !== ESSAY_FORMAT_LABELS[entry.format] ? entry.label : undefined}
          title={entry.title}
          summary={entry.summary}
          date={{ iso: entry.date, label: formatEssayDate(entry.date) }}
          note={entry.note}
          href={entry.href}
          action={`${WRITING.read} ${kind}`}
          more={{ to: "/blog", label: WRITING.all }}
          cover={entry.cover}
        />
      </div>
    </section>
  );
}
