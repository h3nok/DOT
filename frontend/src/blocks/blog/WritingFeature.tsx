import { FeaturedReading } from "../../attention-os/feature";
import HOME_RELEASED from "../../content/home.json";
import { ESSAY_FORMAT_LABELS, formatEssayDate } from "../../content/essays/essays";
import { useDotCopy } from "../../content/editable/useDotCopy";
import type { FeaturedWritingState } from "./useFeaturedWriting";
import { formatWord, type WritingFeatureSurface } from "./writingIndex";

export function WritingFeature({ featured, surface }: { featured: FeaturedWritingState; surface: WritingFeatureSurface }) {
  const copy = useDotCopy("home", HOME_RELEASED).writing;
  const amm = surface === "amm";
  const id = amm ? "amm-latest-writing" : "latest-writing";
  const headingId = `${id}-title`;
  if (featured.status === "none") return null;
  const slot = amm ? "featured-writing-slot featured-writing-slot--screen" : "featured-writing-slot";
  if (featured.status === "loading") return <section id={id} className={slot} aria-busy="true" />;

  const { entry, pinned, dismiss } = featured;
  const kind = formatWord(entry);
  function dismissCard() {
    dismiss();
    document.getElementById("consciousness-101-title")?.focus({ preventScroll: true });
  }
  return (
    <section id={id} className={slot} aria-labelledby={headingId}>
      <FeaturedReading
        headingId={headingId}
        eyebrow={`${pinned ? copy.featured : copy.latest} ${kind}`}
        series={!amm && entry.label !== ESSAY_FORMAT_LABELS[entry.format] ? entry.label : undefined}
        title={entry.title}
        summary={entry.summary}
        date={{ iso: entry.date, label: formatEssayDate(entry.date) }}
        note={entry.note}
        href={entry.href}
        action={`${copy.read} ${kind}`}
        more={amm ? { to: "/amm/editions", label: "All AMM editions" } : { to: "/blog", label: copy.all }}
        cover={entry.cover}
        // AMM's piece has a screen of its own and covers nothing, so there is nothing to dismiss.
        size={amm ? "screen" : "card"}
        onDismiss={amm ? undefined : dismissCard}
      />
    </section>
  );
}
