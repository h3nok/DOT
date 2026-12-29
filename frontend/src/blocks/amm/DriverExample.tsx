import { useState } from "react";
import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { Artwork } from "../../attention-os/explainer/Artwork";
import MEDIA from "../../content/amm-media.json";
import { EditorialCaption } from "../../shared/design-system/Editorial";
import { NucleusMark } from "../../dot/NucleusMark";
import { useAmmContent } from "../../content/editable/useAmmContent";
import { AmmMark } from "./AmmMark";
import "./driver-example.css";

/** The driver's story illustrates a hypothesis. The records and limits live in the inquiry. */
export function DriverExample() {
  const { model: L, analysis, introduction, reflect } = useAmmContent();
  const [protectedDriver, setProtectedDriver] = useState(false);
  return (
    <details id="inquiry-example">
      <summary>{L.studyTitle}</summary>
      <div className="amm-study-opening">
        <div className="amm-study-copy">
          <p className="amm-study-premise">{L.studyPremise}</p>
          <div className="amm-study-cycle">
            <Link to={analysis.lineageRoute}>
              <NucleusMark size="3.65rem" className="amm-study-symbol" reducedMotion />
              <strong><abbr title="Digital Organism Theory">DOT</abbr></strong>
              <span>{L.dotExperience}</span>
            </Link>
            <svg className="amm-study-arcs" viewBox="0 0 144 60" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path pathLength="1" d="M4 24C44 1 100 1 140 24l-13 1M140 24l-7-11" />
              <path pathLength="1" d="M140 36C100 59 44 59 4 36l13-1M4 36l7 11" />
            </svg>
            <Link to={`${introduction.route}#from-an-individual-loop-to-a-shared-world`}>
              <AmmMark className="amm-study-symbol" />
              <strong><abbr title="American Millennial Manifesto">AMM</abbr></strong>
              <span>{L.ammExperience}</span>
            </Link>
          </div>
        </div>
        <div className="amm-study-art">
          <Artwork image={{ ...MEDIA.reflect["host-and-winch"], title: L.loadTitle }}
            guide={{
              action: L.loadAction, caption: L.loadCaption, credit: reflect.disclosure,
              points: L.loadGuide.map((point, index) => ({
                ...point, x: MEDIA.loadPositions[index][0], y: MEDIA.loadPositions[index][1],
              })),
            }}
          />
          <EditorialCaption as="div" credit={reflect.disclosure} ruled={false} />
        </div>
      </div>
      <label className="amm-study-control">
        <input type="checkbox" role="switch" aria-controls="amm-study-steps" checked={protectedDriver}
          onChange={event => setProtectedDriver(event.target.checked)} />
        {L.protectAction}
      </label>
      <ol className="amm-study-flow" id="amm-study-steps" aria-live="polite" aria-atomic="true">
        {L.studySteps.map(({ term, line, protectedLine }, index) => (
          <li key={index}>
            <strong>{term}</strong>
            <span>{protectedDriver ? protectedLine : line}</span>
            {index < L.studySteps.length - 1 && <i aria-hidden="true" />}
          </li>
        ))}
      </ol>
      <dl className="amm-study-test">
        <div><dt>{L.predictionLabel}</dt><dd>{L.prediction}</dd></div>
        <div><dt>{L.challengeLabel}</dt><dd>{L.challenge}</dd></div>
      </dl>
      <div className="amm-study-links">
        <a href="#inquiry-records">{L.testAction}<ArrowRight aria-hidden="true" /></a>
      </div>
    </details>
  );
}
