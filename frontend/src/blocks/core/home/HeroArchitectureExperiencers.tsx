import {
  ARCHITECTURE_RADII as R, LOCAL_CENTRE as C, membranePath,
} from "./architectureGeometry";
import type { HeroArchitectureIds } from "./HeroArchitectureDefs";

const CELL = membranePath(C.x, C.y, R.local, { amplitude: 2.5, lobes: 4, phase: .4 });
const INNER = membranePath(C.x, C.y, R.local - 8, { amplitude: 1.6, lobes: 4, phase: 2.4 });

/** The Avatar is the living body inside RF₀, through which Little c participates. */
export function HeroArchitectureAvatar({ x, y, scale = 1, secondary = false }: {
  x: number; y: number; scale?: number; secondary?: boolean;
}) {
  return (
    <g className="home-architecture-avatar" data-secondary={secondary || undefined} transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cy="-34" r="11" />
      <path d="M-8-20C-18-17-21-8-22 9L-23 25Q-23 31-18 31L-14 5L-13 24L-14 56H-4L0 28L4 56H14L13 24L14 5L18 31Q23 31 23 25L22 9C21-8 18-17 8-20Z" />
      <circle className="home-architecture-avatar-state" cy="-10" r="2.5" />
    </g>
  );
}

/** Little c receives RF₀'s Stream while remaining outside that Frame, within Big C. */
export function HeroArchitectureExperiencers({ ids, embedded }: { ids: HeroArchitectureIds; embedded: boolean }) {
  const { surfacePrefix, localWashId, arrowId, couplingArrowId, threadId } = ids;
  const streamLabelX = embedded ? 392 : 410;
  return (
    <>
      <g className="home-architecture-awareness-radius">
        <circle className="home-architecture-awareness-ring" cx={C.x} cy={C.y} r={R.awareness} />
      </g>
      <g className="home-architecture-little-c" data-entity="little-c">
        <circle className="home-architecture-local-aura" cx={C.x} cy={C.y} r={R.awareness} fill={`url(#${localWashId})`} />
        <path className="home-architecture-surface" d={CELL} fill={`url(#${surfacePrefix}-local)`} stroke={`url(#${surfacePrefix}-rim)`} filter={`url(#${surfacePrefix}-shadow)`} />
        {embedded && <>
          <path className="home-architecture-local-ring" d={CELL} />
          <path className="home-architecture-local-inner" d={INNER} />
        </>}
        <circle className="home-architecture-local-halo" cx={C.x} cy={C.y} r={R.core + 6.5} />
        <circle className="home-architecture-local-core" cx={C.x} cy={C.y} r={R.core} />
        <circle className="home-architecture-local-pin" cx={C.x} cy={C.y} r="2.25" />
      </g>
      <g className="home-architecture-exchange home-architecture-social-relations">
        <path className="home-architecture-projection-link" d={embedded ? "M258 372C302 351 342 336 378 333" : "M253 369C299 346 350 333 380 333"} aria-hidden="true" />
        <path className="home-architecture-stream" data-flow="reality-stream" d="M380 333H438" markerEnd={`url(#${couplingArrowId})`} pathLength="1" />
        <text className="home-architecture-flow-label home-architecture-stream-label" x={streamLabelX} y="294" textAnchor="middle">
          <tspan x={streamLabelX}>Reality</tspan><tspan x={streamLabelX} dy="1.12em">Stream</tspan>
        </text>
        <path className="home-architecture-canvas-link" data-flow="access-update" d="M490 390V463" markerStart={`url(#${couplingArrowId})`} markerEnd={`url(#${couplingArrowId})`} pathLength="1" />
        <g className="home-architecture-canvas" data-entity="canvas">
          <rect x="422" y="476" width="136" height="66" rx="10" fill={embedded ? undefined : `url(#${surfacePrefix}-canvas)`} />
          {embedded && <line className="home-architecture-canvas-rule" x1="436" y1="511" x2="544" y2="511" aria-hidden="true" />}
          <text x="490" y="501" textAnchor="middle">Canvas</text>
          <path
            className="home-architecture-painting"
            d={embedded
              ? "M438 527C454 516 470 536 490 525S524 516 542 528M438 523C458 534 476 516 494 527S526 534 542 522"
              : "M438 525C451 525 453 518 463 518S479 531 490 528S504 517 516 518S530 527 542 523"}
            pathLength="1"
          />
        </g>
      </g>
      <g className="home-architecture-causal-trace">
        <path className="home-architecture-awareness-trace" data-flow="embodied-action" d="M416 516C374 552 342 528 320 484" stroke={`url(#${threadId})`} markerEnd={`url(#${arrowId})`} pathLength="1" />
        <text className="home-architecture-flow-label home-architecture-action-label" x="366" y="562" textAnchor="middle">Embodied action</text>
      </g>
    </>
  );
}
