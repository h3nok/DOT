import { ArrowRight, BookOpen } from "lucide-react";
import { useRef } from "react";
import { useReveal } from "../../../attention-os/motion";
import HOME_RELEASED from "../../../content/home.json";
import { DotButton } from "../../../shared/DotButton";
import { useDotCopy } from "../../../content/editable/useDotCopy";
import { AmmButton } from "../../amm/AmmControls";
import { AmmMark } from "../../amm/AmmMark";
import { HomeSectionDivider } from "./HomeSectionDivider";

/** AMM’s inquiry into the social contract and DOT’s account of how culture shapes us. */
export function Consciousness101() {
  const HOME = useDotCopy("home", HOME_RELEASED);
  const CULTURE = HOME.culture;
  const root = useRef<HTMLElement>(null);
  useReveal(root);
  return (
    <section
      ref={root}
      id="consciousness-101"
      className="home-environment home-culture-environment"
      aria-labelledby="consciousness-101-title"
    >
      <div className="dot-page-container dot-page-wide">
        <div className="home-section-divider home-section-divider--start" aria-hidden="true" data-reveal>
          <span />
        </div>
        <div className="home-culture-layout">
          <div className="home-culture-card" data-reveal data-reveal-cascade>
            <h2 id="consciousness-101-title" tabIndex={-1} className="dot-section-heading">{CULTURE.socialContractTitle}</h2>
            <p className="home-culture-body">{CULTURE.socialContract}</p>
            <p className="home-culture-body">{CULTURE.socialStakes}</p>
            <AmmButton
              variant="primary"
              to={CULTURE.ammPath}
              label={CULTURE.ammTitle}
              icon={<AmmMark />}
              endIcon={<ArrowRight />}
              className="home-culture-action home-culture-action--amm"
            />
          </div>

          <div className="home-culture-card home-culture-card--love" role="group" aria-labelledby="home-culture-dot-title" data-reveal="1" data-reveal-cascade>
            <h3 id="home-culture-dot-title" className="dot-section-heading">{CULTURE.dotTitle}</h3>
            <p className="home-culture-body">{CULTURE.dotIntro}</p>
            <blockquote className="home-love-statement">
              <p>{HOME.loveDefinition}</p>
            </blockquote>
            <p className="home-culture-body">{CULTURE.loveMeaning}</p>
            <DotButton
              to={CULTURE.sourcePath}
              label={`${CULTURE.sourceKicker} · ${CULTURE.sourceTitle}`}
              icon={<BookOpen />}
              endIcon={<ArrowRight />}
              className="home-culture-action"
            />
          </div>
        </div>
        <HomeSectionDivider href="#possibility-field" layer="origin">Explore the proposed architecture</HomeSectionDivider>
      </div>
    </section>
  );
}
