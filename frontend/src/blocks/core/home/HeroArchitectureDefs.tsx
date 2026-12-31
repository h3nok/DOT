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
  pipeLumenId: string;
  sliceGlowId: string;
  bigCDepthId: string;
  bigCBounceId: string;
  frameDepthId: string;
  otherFrameWashId: string;
};

export function HeroArchitectureDefs({ ids, homepage = false }: { ids: HeroArchitectureIds; homepage?: boolean }) {
  const {
    gridId, arrowId, optionArrowId, constraintArrowId, couplingArrowId, radiusArrowId, fieldWashId,
    frameWashId, localWashId, threadId, frameClipId, surfacePrefix, outerLoopArrowId, innerLoopArrowId,
    pipeLumenId, sliceGlowId, bigCDepthId, bigCBounceId, frameDepthId, otherFrameWashId,
  } = ids;

  return (
    <defs>
      <ArchitectureSurfaceDefs idPrefix={surfacePrefix} homepage={homepage} />
      <pattern id={gridId} width="20" height="20" patternUnits="userSpaceOnUse">
        <circle className="home-architecture-gridpoint" cx="1" cy="1" r="0.75" />
      </pattern>
      <marker
        id={arrowId}
        markerWidth={homepage ? 6 : 8}
        markerHeight={homepage ? 6 : 8}
        viewBox="0 0 8 8"
        refX={homepage ? 7 : 6}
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
        <marker
          key={id}
          id={id}
          markerWidth={homepage ? 7 : 8}
          markerHeight={homepage ? 6 : 8}
          refX={homepage ? 2 : 5.4}
          refY={homepage ? 3 : 3.5}
          orient="auto"
          markerUnits="strokeWidth"
        >
          <path className={className} d={homepage ? "M0 0L7 3L0 6L1.4 3Z" : "M0.5 0.5L6.5 3.5L0.5 6.5Z"} />
        </marker>
      ))}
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
      {/* Runs along the return Intent channel inside the pipe back toward RF₀'s rendered slice. */}
      <linearGradient
        id={threadId}
        x1="435"
        y1="345"
        x2="302"
        y2="384"
        gradientUnits="userSpaceOnUse"
      >
        <stop className="home-architecture-thread-from" offset="0%" />
        <stop className="home-architecture-thread-mid" offset="52%" />
        <stop className="home-architecture-thread-to" offset="100%" />
      </linearGradient>
      {/* Cylindrical cross-section shading for the bidirectional Reality Stream pipe. */}
      <linearGradient id={pipeLumenId} x1="364" y1="348" x2="371" y2="376" gradientUnits="userSpaceOnUse">
        <stop className="home-architecture-pipe-stop-top" offset="0%" />
        <stop className="home-architecture-pipe-stop-core" offset="50%" />
        <stop className="home-architecture-pipe-stop-bot" offset="100%" />
      </linearGradient>
      {/* Selective on-demand illumination: only the active slice around the Avatar renders. */}
      <radialGradient id={sliceGlowId} cx="240" cy="388" r="66" gradientUnits="userSpaceOnUse">
        <stop className="home-architecture-slice-stop-core" offset="0%" />
        <stop className="home-architecture-slice-stop-mid" offset="62%" />
        <stop className="home-architecture-slice-stop-edge" offset="100%" />
      </radialGradient>
      {/* Subsurface depth luminescence and warm RF₀ bounce light inside Big C. */}
      <radialGradient id={bigCDepthId} cx="38%" cy="33%" r="64%">
        <stop className="home-architecture-big-c-depth-core" offset="0%" />
        <stop className="home-architecture-big-c-depth-mid" offset="56%" />
        <stop className="home-architecture-big-c-depth-edge" offset="100%" />
      </radialGradient>
      <radialGradient id={bigCBounceId} cx="26%" cy="68%" r="48%">
        <stop className="home-architecture-big-c-bounce-core" offset="0%" />
        <stop className="home-architecture-big-c-bounce-edge" offset="100%" />
      </radialGradient>
      {/* Concave chamber-well vignette inside RF₀ and its hypothesized sibling Frames. */}
      <radialGradient id={frameDepthId} cx="46%" cy="44%" r="58%">
        <stop className="home-architecture-frame-well-core" offset="0%" />
        <stop className="home-architecture-frame-well-mid" offset="74%" />
        <stop className="home-architecture-frame-well-rim" offset="100%" />
      </radialGradient>
      <radialGradient id={otherFrameWashId} cx="38%" cy="34%" r="72%">
        <stop className="home-architecture-other-wash-light" offset="0%" />
        <stop className="home-architecture-other-wash-shade" offset="100%" />
      </radialGradient>
      <clipPath id={frameClipId}>
        <circle cx={FRAME_CENTRE.x} cy={FRAME_CENTRE.y} r={R.frame} />
      </clipPath>
    </defs>
  );
}
