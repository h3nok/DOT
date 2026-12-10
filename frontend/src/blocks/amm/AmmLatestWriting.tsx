import { FeaturedReading } from "../../attention-os/feature";
import { formatEssayDate } from "../../content/essays/essays";
import { useAmmContent } from "../../content/editable/useAmmContent";
import { useFeaturedWriting } from "../blog/useFeaturedWriting";
import { formatWord } from "../blog/writingIndex";

/**
 * The screen after the AMM opening: the newest AMM piece, or the one the author features on the
 * home page when it is an AMM piece (ADR-0063). It names the piece and offers one way in; the
 * editions are a quiet alternative. The series goes unsaid here: everything on this page is AMM.
 * While the piece loads the screen holds its place, empty and busy, so the screens after it do
 * not move; it is absent only when there is nothing to show.
 */
export function AmmLatestWriting() {
  const AMM = useAmmContent();
  const featured = useFeaturedWriting({ series: AMM.series });
  if (featured.status === "none") return null;
  if (featured.status === "loading") return <section id="amm-latest" className="inq-scene amm-latest" data-tone="paper" aria-busy="true" />;
  const { entry, pinned } = featured;
  const kind = formatWord(entry);
  return (
    <section id="amm-latest" className="inq-scene amm-latest" data-tone="paper" aria-labelledby="amm-latest-title">
      <div className="inq-scene-frame">
        <FeaturedReading
          headingId="amm-latest-title"
          eyebrow={`${pinned ? AMM.latest.featured : AMM.latest.latest} ${kind}`}
          title={entry.title}
          summary={entry.summary}
          date={{ iso: entry.date, label: formatEssayDate(entry.date) }}
          note={entry.note}
          href={entry.href}
          action={`${AMM.latest.read} ${kind}`}
          more={{ to: "/amm/editions", label: AMM.latest.all }}
          cover={entry.cover}
        />
      </div>
    </section>
  );
}
