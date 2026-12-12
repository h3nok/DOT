import { ARCHITECTURE_RADII as R, FRAME_CENTRE } from "./architectureGeometry";
import { ArchitectureSurfaceDefs } from "./ArchitectureSurfaceDefs";

export type HeroArchitectureIds = {
  gridId: string;
  arrowId: string;
  optionArrowId: string;
  constraintArrowId: string;
  couplingArrowId: string;
  radiusArrowId: string;
  fieldWashId: string;
  frameWashId: string;
  localWashId: string;
  threadId: string;
  frameClipId: string;
  surfacePrefix: string;
  outerLoopArrowId: string;
  innerLoopArrowId: string;
  outerFlowId: string;
  innerFlowId: string;
};

export function HeroArchitectureDefs({ ids, compactArrows = false }: { ids: HeroArchitectureIds; compactArrows?: boolean }) {
  const {
    gridId, arrowId, optionArrowId, constraintArrowId, couplingArrowId, radiusArrowId, fieldWashId,
    frameWashId, localWashId, threadId, frameClipId, surfacePrefix, outerLoopArrowId, innerLoopArrowId,
    outerFlowId, innerFlowId,
  } = ids;

  return (
    <defs>
      <ArchitectureSurfaceDefs idPrefix={surfacePrefix} />
      <pattern id={gridId} width="20" height="20" patternUnits="userSpaceOnUse">
        <circle className="home-architecture-gridpoint" cx="1" cy="1" r="0.75" />
      </pattern>
      <marker
        id={arrowId}
        markerWidth={compactArrows ? 6 : 8}
        markerHeight={compactArrows ? 6 : 8}
        viewBox="0 0 8 8"
        refX={compactArrows ? 7 : 6}
        refY="4"
        orient="auto"
        markerUnits="strokeWidth"
      >
        <path className="home-architecture-arrow" d="M0 0L8 4L0 8Z" />
      </marker>
      <marker
        id={optionArrowId}
        markerWidth="6"
        markerHeight="6"
        refX="5"
        refY="3"
        orient="auto"
        markerUnits="strokeWidth"
      >
        {/* Open chevron: an option offered, not yet an action taken. */}
        <path className="home-architecture-option-arrow" d="M1 0L6 3L1 6" />
      </marker>
      <marker
        id={constraintArrowId}
        markerWidth="6"
        markerHeight="6"
        refX="5"
        refY="3"
        orient="auto"
        markerUnits="strokeWidth"
      >
        {/* Solid wedge: constraint and consequence are applied, not offered. */}
        <path className="home-architecture-constraint-arrow" d="M0 0L6 3L0 6Z" />
      </marker>
      <marker
        id={couplingArrowId}
        markerWidth="6"
        markerHeight="6"
        refX="4.6"
        refY="3"
        orient="auto-start-reverse"
        markerUnits="strokeWidth"
      >
        <path className="home-architecture-coupling-arrow" d="M0.6 0.6L5 3L0.6 5.4Z" />
      </marker>
      <marker
        id={radiusArrowId}
        markerWidth="7"
        markerHeight="7"
        refX="5.2"
        refY="3"
        orient="auto-start-reverse"
        markerUnits="strokeWidth"
      >
        {/* Growth arrowhead: the awareness radius expands. */}
        <path className="home-architecture-radius-arrow" d="M0.6 0.6L5.4 3L0.6 5.4Z" />
      </marker>
      {[
        [outerLoopArrowId, "home-architecture-loop-arrow--outer"],
        [innerLoopArrowId, "home-architecture-loop-arrow--inner"],
      ].map(([id, className]) => (
        <marker key={id} id={id} markerWidth={compactArrows ? 6 : 8} markerHeight={compactArrows ? 6 : 8} refX={compactArrows ? 5 : 5.4} refY={compactArrows ? 3 : 3.5} orient="auto" markerUnits="strokeWidth">
          <path className={className} d={compactArrows ? "M1 1L5 3L1 5Z" : "M0.5 0.5L6.5 3.5L0.5 6.5Z"} />
        </marker>
      ))}
      {compactArrows && (
        <>
          <linearGradient id={outerFlowId} x1="0" y1="640" x2="0" y2="62" gradientUnits="userSpaceOnUse" className="home-architecture-outer-flow">
            <stop offset="0%" stopOpacity="0.12" />
            <stop offset="65%" stopOpacity="0.78" />
            <stop offset="100%" />
          </linearGradient>
          <linearGradient id={innerFlowId} x1="294" y1="0" x2="404" y2="0" gradientUnits="userSpaceOnUse" className="home-architecture-inner-flow">
            <stop offset="0%" stopOpacity="0.18" />
            <stop offset="100%" />
          </linearGradient>
        </>
      )}
      <radialGradient id={fieldWashId} cx="50%" cy="48%" r="52%">
        <stop className="home-architecture-field-stop" offset="0%" stopOpacity="0.14" />
        <stop className="home-architecture-field-stop" offset="58%" stopOpacity="0.05" />
        <stop className="home-architecture-field-stop" offset="100%" stopOpacity="0" />
      </radialGradient>
      <radialGradient id={frameWashId} cx="46%" cy="44%" r="68%">
        <stop className="home-architecture-frame-stop" offset="0%" stopOpacity="0.04" />
        <stop className="home-architecture-frame-stop" offset="68%" stopOpacity="0.14" />
        <stop className="home-architecture-frame-stop" offset="100%" stopOpacity="0.34" />
      </radialGradient>
      <radialGradient id={localWashId} cx="50%" cy="50%" r="50%">
        <stop className="home-architecture-local-stop" offset="0%" stopOpacity="0.38" />
        <stop className="home-architecture-local-stop" offset="46%" stopOpacity="0.14" />
        <stop className="home-architecture-local-stop" offset="100%" stopOpacity="0" />
      </radialGradient>
      {/* Runs along the thread so it gathers colour as consequence returns. */}
      <linearGradient
        id={threadId}
        x1="348"
        y1="352"
        x2="448"
        y2="510"
        gradientUnits="userSpaceOnUse"
      >
        <stop className="home-architecture-thread-from" offset="0%" />
        <stop className="home-architecture-thread-mid" offset="52%" />
        <stop className="home-architecture-thread-to" offset="100%" />
      </linearGradient>
      <clipPath id={frameClipId}>
        <circle cx={FRAME_CENTRE.x} cy={FRAME_CENTRE.y} r={R.frame} />
      </clipPath>
    </defs>
  );
}
