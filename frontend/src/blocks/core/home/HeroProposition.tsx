import type { ReactNode } from "react";
import { BookOpen } from "lucide-react";
import { Link } from "react-router-dom";

import { FocusNav } from "../../../attention-os/focus-nav/FocusNav";
import { SectionTrailerTrigger } from "../../../attention-os/cinema";
import { CINEMA_RELEASED, SECTION_TRAILER_SLUGS } from "../../../content/cinema/catalog";
import HOME_RELEASED from "../../../content/home.json";
import { Disclosure } from "../../../shared/Disclosure";
import { useDotCopy } from "../../../content/editable/useDotCopy";

interface HeroPropositionProps {
  inquiry?: ReactNode;
  /** The proposed architecture is the centre of the opening composition. */
  stage?: ReactNode;
  /** Links to the current writing card when it is available. */
  latest?: string;
}

export function HeroProposition({ inquiry, stage, latest }: HeroPropositionProps) {
  const HOME = useDotCopy("home", HOME_RELEASED);
  return (
    <div className="home-hero-proposition">
      <div className="home-hero-opening">
        <div className="home-hero-margin">
          <div className="home-hero-byline">
            <div className="home-hero-kicker">
              <span className="dot-mark" aria-hidden="true" />
              <span>Digital Organism Theory</span>
            </div>
          </div>

          <div className="home-hero-masthead">
            <h1 className="dot-page-heading home-hero-title">
              <span>{HOME.title}</span>
            </h1>
            <p className="home-hero-subtitle">
              {HOME.criticalLine}
            </p>
          </div>

          <div className="home-hero-entrances">
            <FocusNav
              className="home-hero-entry"
              label="Begin exploring DOT"
              primary={{
                to: "/book/digital-organism-theory/preface?path=start-where-you-live",
                label: HOME.primaryAction,
                icon: <BookOpen strokeWidth={1.5} />,
              }}
            />

            <nav className="home-entry-links" aria-label="More ways to explore">
              {CINEMA_RELEASED && <SectionTrailerTrigger
                filmSlug={SECTION_TRAILER_SLUGS.dotHome}
                label="Watch the trailer"
              />}
              <a href="#possibility-field">{HOME.explore.architectureLabel}</a>
              {/* The concepts, each opening on its 16-second film (ADR-0030, 2026-12-12). */}
              <Link to="/academy#academy-concepts">{HOME.explore.filmLabel}</Link>
              {latest && <a href="#latest-writing">{latest}</a>}
            </nav>
          </div>
        </div>

        {stage}
      </div>

      {inquiry && (
        <Disclosure className="home-hero-inquiry" summary="Have a question about Book One?">
          {inquiry}
        </Disclosure>
      )}
    </div>
  );
}

export default HeroProposition;
