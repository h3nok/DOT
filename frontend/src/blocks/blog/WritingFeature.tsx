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
  if (featured.status === "loading") return amm ? null : <section id={id} className="featured-writing-slot" aria-busy="true" />;

  const { entry, pinned, dismiss } = featured;
  const kind = formatWord(entry);
  function dismissCard() {
    const returnFocus = !amm || document.getElementById(id)?.contains(document.activeElement);
    dismiss();
    if (returnFocus) document.getElementById(amm ? "amm-title" : "consciousness-101-title")?.focus({ preventScroll: true });
  }
  return (
    <section
      id={id}
      className={amm ? "featured-writing-slot featured-writing-slot--floating" : "featured-writing-slot"}
      aria-labelledby={headingId}
      onKeyDown={amm ? event => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        dismissCard();
      } : undefined}
    >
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
        cover={amm ? undefined : entry.cover}
        onDismiss={dismissCard}
      />
    </section>
  );
}
