import {
  ARCHITECTURE_RADII as R, LOCAL_CENTRE as C, membranePath,
} from "./architectureGeometry";
import type { HeroArchitectureIds } from "./HeroArchitectureDefs";

const CELL = membranePath(C.x, C.y, R.local, { amplitude: 2.5, lobes: 4, phase: .4 });
const INNER = membranePath(C.x, C.y, R.local - 8, { amplitude: 1.6, lobes: 4, phase: 2.4 });

const SCOPE_TICKS = [-44, -14, 16, 62, 126, 156, 204, 234].map((deg, index) => {
  const rad = (deg * Math.PI) / 180;
  const inner = R.awareness - (index % 2 === 0 ? 4.2 : 2.8);
  const outer = R.awareness + 2.2;
  return {
    deg,
    major: index % 2 === 0,
    x1: C.x + Math.cos(rad) * inner,
    y1: C.y + Math.sin(rad) * inner,
    x2: C.x + Math.cos(rad) * outer,
    y2: C.y + Math.sin(rad) * outer,
  };
});

const PIPE_RIBS = [
  { cx: 333, cy: 368.4, rx: 2.5, ry: 11.6 },
  { cx: 370, cy: 359.1, rx: 2.45, ry: 11.2 },
  { cx: 407, cy: 349.6, rx: 2.4, ry: 10.8 },
] as const;

/** The Avatar is the living body inside RF₀, through which Little c participates. */
export function HeroArchitectureAvatar({ x, y, scale = 1, secondary = false }: {
  x: number; y: number; scale?: number; secondary?: boolean;
}) {
  return (
    <g className="home-architecture-avatar" data-secondary={secondary || undefined} transform={`translate(${x} ${y}) scale(${scale})`}>
      <circle cy="-34" r="11" />
      <path d="M-8-20C-18-17-21-8-22 9L-23 25Q-23 31-18 31L-14 5L-13 24L-14 56H-4L0 28L4 56H14L13 24L14 5L18 31Q23 31 23 25L22 9C21-8 18-17 8-20Z" />
      {!secondary && <circle className="home-architecture-avatar-aura" cy="-10" r="6.4" />}
      <circle className="home-architecture-avatar-state" cy="-10" r="2.5" />
    </g>
  );
}

/** Little c receives RF₀'s active rendered slice (body + physical world) through a bidirectional Reality Stream pipe and couples with the Canvas through Intent. */
export function HeroArchitectureExperiencers({ ids, embedded }: { ids: HeroArchitectureIds; embedded: boolean }) {
  const {
    surfacePrefix, localWashId, arrowId, couplingArrowId, threadId, pipeLumenId,
  } = ids;
  const streamLabelX = embedded ? 380 : 362;
  return (
    <>
      <g className="home-architecture-awareness-radius">
        {!embedded && (
          <g className="home-architecture-scope-waves" aria-hidden="true" pointerEvents="none">
            <circle className="home-architecture-scope-wave" cx={C.x} cy={C.y} r={R.awareness} />
            <circle className="home-architecture-scope-wave home-architecture-scope-wave--delayed" cx={C.x} cy={C.y} r={R.awareness} />
          </g>
        )}
        <circle className="home-architecture-awareness-inner" cx={C.x} cy={C.y} r={R.awareness - 5.5} />
        <circle className="home-architecture-awareness-ring" cx={C.x} cy={C.y} r={R.awareness} />
        <g className="home-architecture-scope-ticks" aria-hidden="true">
          {SCOPE_TICKS.map(({ deg, major, x1, y1, x2, y2 }) => (
            <line key={deg} data-major={major || undefined} x1={x1} y1={y1} x2={x2} y2={y2} />
          ))}
        </g>
      </g>
      <g className="home-architecture-little-c" data-entity="little-c">
        <circle className="home-architecture-local-aura" cx={C.x} cy={C.y} r={R.awareness} fill={`url(#${localWashId})`} />
        <path className="home-architecture-surface" d={CELL} fill={`url(#${surfacePrefix}-local)`} stroke={`url(#${surfacePrefix}-rim)`} filter={`url(#${surfacePrefix}-shadow)`} />
        {!embedded && <ellipse cx={C.x - 14} cy={C.y - 23} rx="19" ry="7" transform={`rotate(-32 ${C.x - 14} ${C.y - 23})`} fill={`url(#${surfacePrefix}-reflection)`} />}
        {embedded && <path className="home-architecture-local-ring" d={CELL} />}
        <path className="home-architecture-local-inner" d={INNER} />
        <circle className="home-architecture-local-mantle" cx={C.x} cy={C.y} r={R.core + 14.5} />
        <circle className="home-architecture-local-halo" cx={C.x} cy={C.y} r={R.core + 6.5} />
        <circle className="home-architecture-local-core" cx={C.x} cy={C.y} r={R.core} />
        <circle className="home-architecture-local-pin" cx={C.x} cy={C.y} r="2.25" />
      </g>
      <g className="home-architecture-exchange home-architecture-social-relations">
        {/* Sculpted bidirectional Reality Stream pipe connecting RF₀'s active rendered slice to Little c. */}
        <g className="home-architecture-pipe">
          <path
            className="home-architecture-pipe-lumen"
            d="M296 365C345 355 394 338 443 329.5L443 350.5C394 360 345 379 296 389Z"
            fill={`url(#${pipeLumenId})`}
          />
          {PIPE_RIBS.map(({ cx, cy, rx, ry }) => (
            <ellipse
              key={cx}
              className="home-architecture-pipe-rib"
              cx={cx}
              cy={cy}
              rx={rx}
              ry={ry}
              transform={`rotate(-14 ${cx} ${cy})`}
            />
          ))}
          <path
            className="home-architecture-pipe-highlight"
            d="M299 366.8C346 356.8 394 340 440 331.4"
          />
          <path
            className="home-architecture-pipe-septum"
            d="M301 377C347 367.5 394 350.5 438 340.5"
          />
          <path
            className="home-architecture-pipe-wall"
            d="M296 365C345 355 394 338 443 329.5M296 389C345 379 394 360 443 350.5"
          />
          <ellipse className="home-architecture-pipe-collar" cx="296" cy="377" rx="2.8" ry="12" />
          <ellipse className="home-architecture-pipe-collar home-architecture-pipe-collar--local" cx="443" cy="340" rx="2.6" ry="10.5" />
          {/* Forward stream inside pipe: rendered body + physical slice -> Little c. */}
          <path
            className="home-architecture-stream"
            data-flow="reality-stream"
            d="M303 372C348 363 394 346.5 435 335.5"
            markerEnd={`url(#${couplingArrowId})`}
            pathLength="1"
          />
          {!embedded && (
            <>
              <path
                className="home-architecture-stream-flow"
                d="M303 372C348 363 394 346.5 435 335.5"
                pathLength="1"
                aria-hidden="true"
                pointerEvents="none"
              />
              <path
                className="home-architecture-intent-flow"
                d="M436 345C394 354.5 348 371.5 305 381.5"
                pathLength="1"
                aria-hidden="true"
                pointerEvents="none"
              />
            </>
          )}
        </g>
        <path className="home-architecture-stream-callout" d={embedded ? "M384 265L397 336" : "M366 255L397 336"} aria-hidden="true" />
        <circle className="home-architecture-stream-callout-dot" cx="397" cy="339" r="1.9" aria-hidden="true" />
        <text className="home-architecture-flow-label home-architecture-stream-label" x={streamLabelX} y={embedded ? 242 : 224} textAnchor="middle">
          <tspan x={streamLabelX}>Reality</tspan><tspan x={streamLabelX} dy="1.1em">Stream</tspan>
        </text>
        <path
          className="home-architecture-canvas-link"
          data-flow="access-update"
          d="M490 388V426M490 448V473"
          markerStart={`url(#${couplingArrowId})`}
          markerEnd={`url(#${couplingArrowId})`}
          pathLength="1"
        />
        {!embedded && (
          <path
            className="home-architecture-canvas-flow"
            d="M490 388V426M490 448V473"
            pathLength="1"
            aria-hidden="true"
            pointerEvents="none"
          />
        )}
        <text className="home-architecture-micro-label home-architecture-intent-pipe-label" x="490" y="441" textAnchor="middle">
          Intent
        </text>
        <g className="home-architecture-canvas" data-entity="canvas">
          {!embedded && (
            <rect
              className="home-architecture-canvas-depth"
              x="418"
              y="484.5"
              width="144"
              height="66"
              rx="10"
              aria-hidden="true"
            />
          )}
          <rect className="home-architecture-canvas-plate" x="418" y="482" width="144" height="66" rx="10" fill={embedded ? undefined : `url(#${surfacePrefix}-canvas)`} />
          {!embedded && (
            <rect
              className="home-architecture-canvas-inset"
              x="422"
              y="486"
              width="136"
              height="58"
              rx="7.2"
              aria-hidden="true"
            />
          )}
          <line className="home-architecture-canvas-rule" x1="435" y1="507" x2="545" y2="507" aria-hidden="true" />
          <text x="490" y="501.5" textAnchor="middle">Canvas</text>
          {!embedded && (
            <path
              className="home-architecture-painting-echo"
              d="M438 521C453 515 469 525 490 516.5S523 513 542 520.5"
              aria-hidden="true"
            />
          )}
          <path
            className="home-architecture-painting"
            d={embedded
              ? "M438 519C454 510 470 526 490 517S524 510 542 520M438 515C458 524 476 510 494 519S526 524 542 514"
              : "M438 518C451 518 453 512 463 512S479 523 490 520S504 511 516 512S530 520 542 516"}
            pathLength="1"
          />
          <text className="home-architecture-canvas-sub" x="490" y="538" textAnchor="middle">Painting · culture</text>
        </g>
      </g>
      {/* Return channel inside the bidirectional Reality Stream pipe: embodied response & selective render demand in RF₀. */}
      <g className="home-architecture-causal-trace">
        <path
          className="home-architecture-awareness-trace"
          data-flow="embodied-action"
          d="M436 345C394 354.5 348 371.5 305 381.5"
          stroke={`url(#${threadId})`}
          markerEnd={`url(#${arrowId})`}
          pathLength="1"
        />
      </g>
    </>
  );
}
