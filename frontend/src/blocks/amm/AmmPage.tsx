import { useRef } from "react";
import { Link, Navigate, useLocation } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import { ArrowDown, ArrowRight } from "lucide-react";
import { useAmmContent } from "../../content/editable/useAmmContent";
import { pageUrl } from "../../content/pageUrl";
import { CINEMA_RELEASED, SECTION_TRAILER_SLUGS } from "../../content/cinema/catalog";
import { SectionTrailerTrigger } from "../../attention-os/cinema";
import { ShareMenu } from "../../attention-os/share";
import { AmmShell } from "./AmmIdentity";
import { AmmButton } from "./AmmControls";
import { AMM_PARTS } from "./ammReading";
import { useChapterMinutes } from "./useChapterMinutes";
import MEDIA from "../../content/amm-media.json";
import { AmmFeature } from "./AmmFeature";
import { AmmHomeScreens } from "./AmmHomeScreens";
import { AmmMarked } from "./AmmScreens";
import { WritingFeature } from "../blog/WritingFeature";
import { useFeaturedWriting } from "../blog/useFeaturedWriting";
import { formatWord } from "../blog/writingIndex";
import { Hearth } from "../../attention-os/hearth";
import { useReveal } from "../../attention-os/motion";
import { EditorialCaption } from "../../shared/design-system/Editorial";
import "../../attention-os/explainer/reading-scene.css";
import "./amm-home.css";

/**
 * The AMM home (the author, 2026-11-19): the opening shows the country lived in against
 * the country described, the Inversion, carried by the painting, and gives the citizen the
 * author's message. Its words are editable in Studio. Beneath it: the author's latest writing on
 * a screen of its own, led by its artwork (ADR-0067), then what a stable society
 * requires, the model (the Inversion, the Host, the Leech, its body today, how it feeds),
 * and the book.
 *
 * Reading never advances or loads more by itself (L1, L2, L3).
 * The public hero has one silent loop (ADR-0052). Its fire, like the Inversion's, burns once when the
 * reader arrives and goes down to still embers (Hearth). The flame lights the words, never the Host.
 */
export default function AmmPage() {
  const AMM = useAmmContent();
  const { hash, search } = useLocation();
  const featured = useFeaturedWriting("amm");
  const asks = useChapterMinutes();
  const page = useRef<HTMLDivElement>(null);
  useReveal(page);
  // Preserve existing archive and subscription bookmarks after shortening the landing.
  if (["#amm-chapters", "#amm-editions", "#amm-subscribe"].includes(hash) || new URLSearchParams(search).has("page")) {
    return <Navigate to={`/amm/editions${search}${hash}`} replace />;
  }
  return <AmmShell><div ref={page}>
    <Helmet><title>{AMM.title}</title><meta name="description" content={AMM.description} /><meta property="og:title" content={AMM.title} /><meta property="og:description" content={AMM.description} /><meta property="og:image" content={`https://dotheory.org${MEDIA.illustration.fallback}`} /><meta property="og:image:alt" content={AMM.artwork.alt} /><meta name="twitter:card" content="summary_large_image" /><meta name="twitter:image" content={`https://dotheory.org${MEDIA.illustration.fallback}`} /></Helmet>
    <section className="reading-scene amm-hero amm-hero--inquiry" aria-labelledby="amm-title">
      <Hearth seed={4} />
      <div className="amm-hero-grid">
        <div className="amm-hero-copy">
          <h1 id="amm-title" tabIndex={-1} className="amm-hero-title amm-lit" data-reveal>{AMM.model.heroTitle}</h1>
          {AMM.model.heroLine && <p className="amm-home-premise" data-reveal="1"><AmmMarked text={AMM.model.heroLine} /></p>}
        </div>
        <div className="amm-hero-visual" data-reveal="2">
          <AmmFeature />
          <EditorialCaption
            as="div"
            caption={AMM.model.mirrorKey}
            credit={AMM.reflect.disclosure}
            captionClassName="amm-hero-key"
            creditClassName="amm-art-disclosure"
          />
        </div>
        <div className="amm-hero-actions" data-reveal="2">
          <AmmButton variant="primary" size="lead" to={AMM.introduction.route} label={AMM.heroAction} asks={asks(AMM_PARTS[0].slug)} endIcon={<ArrowRight />} />
          {CINEMA_RELEASED && <SectionTrailerTrigger
            filmSlug={SECTION_TRAILER_SLUGS.ammHome}
            label="Trailer"
            showDuration={false}
            variant="amm"
          />}
          {/* Its place is held while it loads, so the opening never moves under the reader. */}
          {featured.status === "loading" && <span className="amm-hero-latest amm-hero-latest--held" aria-hidden="true"><span>&nbsp;</span> <strong>&nbsp;<br />&nbsp;</strong></span>}
          {featured.status === "ready" && <Link className="amm-hero-latest" to={featured.entry.href}>
            <span>{featured.pinned ? "Featured" : "Latest"} {formatWord(featured.entry)}</span>{" "}
            <strong>{featured.entry.title}</strong>
          </Link>}
          <ShareMenu piece={{ url: pageUrl("/amm"), title: AMM.title }} align="start" />
        </div>
      </div>
      <div className="amm-hero-threshold">
        <AmmButton variant="quiet" href="#amm-thesis" className="amm-hero-thesis-link" label={AMM.model.thesisTitle} endIcon={<ArrowDown />} />
      </div>
    </section>
    <WritingFeature featured={featured} surface="amm" />
    <AmmHomeScreens />
  </div></AmmShell>;
}
