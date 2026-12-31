import { useEffect, useId, useRef, useState, type CSSProperties } from "react";
import { useInView } from "framer-motion";
import { useOrganismFieldAnchor } from "../../../organism/OrganismContext";

import { ARCHITECTURE_RADII as R, BIG_C_CENTRE as B, C1_TRANSFORM, FRAME_CENTRE as F } from "./architectureGeometry";
import { HeroArchitectureDefs, type HeroArchitectureIds } from "./HeroArchitectureDefs";
import { HeroArchitectureAvatar, HeroArchitectureExperiencers } from "./HeroArchitectureExperiencers";
import { HeroArchitectureLabels } from "./HeroArchitectureLabels";
import { HeroArchitectureOtherFrames } from "./HeroArchitectureOtherFrames";
import { HeroEmergence } from "./HeroEmergence";

/** Each part of the figure opens the homepage section that explains it. */
const ARCHITECTURE_SECTIONS = {
  te: "possibility-field",
  "big-c": "big-c",
  rf0: "reality-frame",
  rfn: "reality-frame",
  "little-c": "little-c",
} as const;

type ArchitecturePartId = keyof typeof ARCHITECTURE_SECTIONS;

const FIELD_RAYS = [-142, -108, -74, -40, 34, 68, 102, 136] as const;
/* Subtle emergence ticks where Big C condenses out of the surrounding T × E field. */
const EMERGENCE_CORONA_TICKS = Array.from({ length: 36 }, (_, index) => {
  const deg = index * 10;
  // Leave a clean window at top-centre where labels and loop arrows meet.
  if (deg > 258 && deg < 282) return null;
  const rad = (deg * Math.PI) / 180;
  const major = index % 3 === 0;
  const r1 = R.bigC + 2.5;
  const r2 = R.bigC + (major ? 7.5 : 4.8);
  return {
    deg,
    major,
    x1: 348 + Math.cos(rad) * r1,
    y1: 352 + Math.sin(rad) * r1,
    x2: 348 + Math.cos(rad) * r2,
    y2: 352 + Math.sin(rad) * r2,
  };
}).filter((tick): tick is NonNullable<typeof tick> => tick !== null);

/* Big C's inner membrane, just inside its edge, plus internal depth strata. */
const INNER_MEMBRANE = R.bigC - 8;
const BIG_C_STRATA_RADII = [252, 204, 152] as const;

const BIG_C_MEMBRANE_NODES = [-116, -72, -28, 18, 64, 112, 158, 204].map(
  (angle, index) => {
    const radians = (angle * Math.PI) / 180;
    const innerRadius = INNER_MEMBRANE;
    const outerRadius = R.bigC;

    return {
      angle,
      radius: index % 3 === 0 ? 3.2 : 2.4,
      x1: 348 + Math.cos(radians) * innerRadius,
      y1: 352 + Math.sin(radians) * innerRadius,
      x2: 348 + Math.cos(radians) * outerRadius,
      y2: 352 + Math.sin(radians) * outerRadius,
    };
  },
);

const BIG_C_ORGANELLE_NODES = [
  -138, -94, -50, -6, 41, 88, 135, 181, 227,
].map((angle, index) => {
  const radians = (angle * Math.PI) / 180;
  const radius = R.membrane;
  return {
    angle,
    r: index % 2 === 0 ? 2 : 1.4,
    x: 348 + Math.cos(radians) * radius,
    y: 352 + Math.sin(radians) * radius,
  };
});

const POLAR_TICKS = Array.from({ length: 24 }, (_, index) => {
  const angle = index * Math.PI / 12;
  const major = index % 6 === 0;
  const inner = R.frame + (major ? 2 : 5);
  const outer = R.frame + 10;
  return { angle, major,
    x1: F.x + Math.cos(angle) * inner, y1: F.y + Math.sin(angle) * inner,
    x2: F.x + Math.cos(angle) * outer, y2: F.y + Math.sin(angle) * outer,
  };
});

const polar = (radius: number, angleDeg: number) => ({
  x: B.x + Math.cos((angleDeg * Math.PI) / 180) * radius,
  y: B.y + Math.sin((angleDeg * Math.PI) / 180) * radius,
});

/** Directional arcs that follow the outline of each process. */
const loopPath = (radius: number, startDeg: number, endDeg: number) => {
  const start = polar(radius, startDeg);
  const end = polar(radius, endDeg);
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M${start.x.toFixed(1)} ${start.y.toFixed(1)}A${radius} ${radius} 0 ${largeArc} 1 ${end.x.toFixed(1)} ${end.y.toFixed(1)}`;
};
const OUTER_RADIUS = (R.membrane + R.origin) / 2;
const OUTER_LOOP = loopPath(OUTER_RADIUS, -70, 250);
const INNER_LOOP = loopPath(56, 70, 350);
// Rotate the arrowhead through the same angle as the line being drawn.
const processArc = (radius: number, start: number, end: number) => ({
  d: loopPath(radius, start, end),
  // One viewBox width, so the non-scaling dash spans 100cqw at any size.
  pathLength: 700,
  style: {
    transformOrigin: `${B.x}px ${B.y}px`,
    "--process-start": `${start - end}deg`,
  } as CSSProperties,
});
// Leave the top open over Big C's name, and the lower left of Little c
// open for the incoming Reality Stream and the connection to the Canvas.
const OUTER_ARC = processArc(OUTER_RADIUS, -76, 254);
const INNER_ARC = processArc((R.local + R.awareness) / 2, 196, 414);
const MEMBRANE_LIGHT = loopPath(R.bigC - 2, 198, 270);
const MEMBRANE_BOUNCE = loopPath(R.bigC - 2, 28, 83);

function conserveData() {
  if (typeof navigator === "undefined") return true;
  const { connection } = navigator as Navigator & {
    connection?: { saveData?: boolean; effectiveType?: string };
  };
  return connection?.saveData || connection?.effectiveType?.endsWith("2g");
}

/** The reader can skip the entrance at any point. Late image events never rewind it. */
function useEmergence(inView: boolean, still: boolean) {
  const [phase, setPhase] = useState<"waiting" | "ready" | "still">(
    () => still || conserveData() ? "still" : "waiting",
  );
  if (still && phase !== "still") setPhase("still");

  useEffect(() => {
    if (!inView || phase !== "waiting") return;
    // Don't hold the diagram back for a missing image or a slow connection.
    const timer = window.setTimeout(() => setPhase("still"), 1400);
    return () => window.clearTimeout(timer);
  }, [inView, phase]);

  return {
    phase,
    reveal: () => setPhase(current => current === "waiting" ? "ready" : current),
    finish: () => setPhase("still"),
  };
}

/**
 * Code-native rendering of DOT's proposed layered architecture.
 *
 * This is intentionally separate from the book's state-machine illustration:
 * the hero identifies the hypothesis, while the book diagram explains transition.
 * Sharing either drawing would make a future editorial change to one silently
 * alter the meaning of the other.
 */
export function HeroArchitecture({ embedded = false, still = false }: {
  still?: boolean;
  /**
   * Drawn inside another surface, such as the film's closing: it emerges at once and leaves
   * the living background anchored to the homepage's own diagram.
   */
  embedded?: boolean;
} = {}) {
  const figure = useRef<HTMLElement>(null);
  const inView = useInView(figure, { once: true, amount: 0.3 });
  const entrance = useEmergence(inView, embedded || still);
  const homeFieldAnchor = useOrganismFieldAnchor({
    kind: "architecture",
    coreRatio: R.core / R.origin,
  });
  // An embedded copy leaves the living background anchored to the homepage's own diagram.
  const fieldAnchor = embedded ? undefined : homeFieldAnchor;
  const instanceId = useId().replaceAll(":", "");
  const ids: HeroArchitectureIds = {
    gridId: `${instanceId}-hero-rf-grid`,
    arrowId: `${instanceId}-hero-trace-arrow`,
    optionArrowId: `${instanceId}-hero-option-arrow`,
    constraintArrowId: `${instanceId}-hero-constraint-arrow`,
    couplingArrowId: `${instanceId}-hero-coupling-arrow`,
    radiusArrowId: `${instanceId}-hero-radius-arrow`,
    fieldWashId: `${instanceId}-hero-field-wash`,
    frameWashId: `${instanceId}-hero-frame-wash`,
    localWashId: `${instanceId}-hero-local-wash`,
    threadId: `${instanceId}-hero-thread`,
    frameClipId: `${instanceId}-hero-frame-clip`,
    surfacePrefix: `${instanceId}-hero-surface`,
    outerLoopArrowId: `${instanceId}-hero-outer-loop-arrow`,
    innerLoopArrowId: `${instanceId}-hero-inner-loop-arrow`,
    pipeLumenId: `${instanceId}-hero-pipe-lumen`,
    sliceGlowId: `${instanceId}-hero-slice-glow`,
    bigCDepthId: `${instanceId}-hero-big-c-depth`,
    bigCBounceId: `${instanceId}-hero-big-c-bounce`,
    frameDepthId: `${instanceId}-hero-frame-depth`,
    otherFrameWashId: `${instanceId}-hero-other-frame-wash`,
  };
  const {
    gridId, fieldWashId, frameWashId, frameClipId, surfacePrefix, sliceGlowId,
    bigCDepthId, bigCBounceId, frameDepthId, otherFrameWashId,
  } = ids;
  const titleId = `${instanceId}-hero-architecture-title`;
  const descriptionId = `${instanceId}-hero-architecture-description`;
  const partAt = (target: EventTarget) =>
    ((target as Element).closest("[data-part]")?.getAttribute("data-part") as ArchitecturePartId | null) ?? null;

  return (
    <figure
      ref={figure}
      className="home-hero-architecture"
      data-origin-field={embedded ? "diagram" : "background"}
      data-emergence={entrance.phase}
      onFocusCapture={entrance.finish}
      aria-labelledby={titleId}
    >
      {/* Pointer shortcut only: the hero's "Explore the architecture" link and the
          page map reach the same sections from the keyboard. */}
      <svg
        className="home-hero-architecture__svg"
        viewBox="0 0 700 700"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        focusable="false"
        onClick={(event) => {
          if ((event.target as Element).closest("a")) return;
          const part = partAt(event.target);
          if (part) document.getElementById(ARCHITECTURE_SECTIONS[part])?.scrollIntoView({ block: "start" });
        }}
      >
        <title id={titleId}>DOT diagram</title>
        <desc id={descriptionId}>
          In DOT’s model, Big C emerges as a conscious process that recognizes patterns, including its own.
          Two clockwise arrows show the processes of Big C and Little c. Big C generates Reality Frames.
          Little c, the local experiencer, interprets the Reality Stream and forms Intent. The diagram shows relationships, not measured physical locations.
          Big C contains RF₀ and Little c. RF₀ is an experience laboratory shared through living bodies.
          Little c is outside RF₀ and embodied by a living body inside it. Big C renders a slice of RF₀ that includes the body and its immediate surroundings.
          The Reality Stream runs from RF₀ to Little c. Little c acts through the body in return.
          Intent couples Little c with the Canvas, which carries and updates local state. Scope marks available access and action.
          Other Frames are hypotheses. T × E is Speculation and represents the preexisting conditions outside Big C.
        </desc>
        <HeroArchitectureDefs ids={ids} homepage={!embedded} />

        <g data-part="te">
        <circle
          className="home-architecture-field-wash"
          cx="348"
          cy="352"
          r={R.origin - 4}
          fill={`url(#${fieldWashId})`}
        />

        <circle ref={fieldAnchor} className="home-architecture-origin-boundary" cx="348" cy="352" r={R.origin} />

        <g className="home-architecture-field-contours" aria-hidden="true">
          {FIELD_RAYS.map((angle) => {
            const start = polar(R.origin + 2, angle);
            const end = polar(R.origin + 18, angle);
            return <line key={angle} x1={start.x} y1={start.y} x2={end.x} y2={end.y} />;
          })}
        </g>
        </g>

        <g data-part="big-c">
        {!embedded && (
          <circle
            className="home-architecture-big-c-horizon"
            cx={B.x}
            cy={B.y}
            r={R.bigC + 1}
            aria-hidden="true"
            pointerEvents="none"
          />
        )}
        <circle
          className="home-architecture-big-c-zone home-architecture-surface"
          cx="348"
          cy="352"
          r={R.bigC}
          fill={`url(#${surfacePrefix}-big-c)`}
          stroke={`url(#${surfacePrefix}-rim)`}
          filter={`url(#${surfacePrefix}-shadow)`}
        />

        {!embedded && (
          <g className="home-architecture-big-c-depth" aria-hidden="true" pointerEvents="none">
            <circle cx={B.x} cy={B.y} r={R.bigC - 3} fill={`url(#${bigCDepthId})`} />
            <circle cx={B.x} cy={B.y} r={R.bigC - 5} fill={`url(#${bigCBounceId})`} />
          </g>
        )}

        {!embedded && inView && <HeroEmergence {...entrance} />}

        {embedded && (
          <g className="home-architecture-big-c">
            <circle data-contour="1" cx={B.x} cy={B.y} r={R.bigC} />
          </g>
        )}
        <g className="home-architecture-big-c-strata" aria-hidden="true">
          <circle className="home-architecture-inner-membrane" cx={B.x} cy={B.y} r={INNER_MEMBRANE} />
          {BIG_C_STRATA_RADII.map((radius, index) => (
            <circle key={radius} className="home-architecture-stratum" data-depth={index + 1} cx={B.x} cy={B.y} r={radius} />
          ))}
        </g>
        <g className="home-architecture-emergence-corona" aria-hidden="true">
          {EMERGENCE_CORONA_TICKS.map(({ deg, major, x1, y1, x2, y2 }) => (
            <line key={deg} data-major={major || undefined} x1={x1} y1={y1} x2={x2} y2={y2} />
          ))}
        </g>

        <g className="home-architecture-organism-membrane" aria-hidden="true">
          {embedded ? (
            <>
              {BIG_C_MEMBRANE_NODES.map(({ angle, radius, x1, y1, x2, y2 }) => (
                <g key={angle} className="home-architecture-organism-node">
                  <line x1={x1} y1={y1} x2={x2} y2={y2} />
                  <circle cx={x2} cy={y2} r={radius} />
                  <circle cx={x2} cy={y2} r={Math.max(1, radius * 0.42)} className="home-architecture-organism-node-core" />
                </g>
              ))}
              {BIG_C_ORGANELLE_NODES.map(({ angle, r, x, y }) => (
                <circle key={angle} className="home-architecture-organelle-node" cx={x} cy={y} r={r} />
              ))}
            </>
          ) : (
            <>
              <ellipse cx="217" cy="145" rx="130" ry="42" transform="rotate(-32 217 145)" fill={`url(#${surfacePrefix}-reflection)`} />
              <path className="home-architecture-membrane-light" d={MEMBRANE_LIGHT} />
              <path className="home-architecture-membrane-bounce" d={MEMBRANE_BOUNCE} />
            </>
          )}
        </g>
        </g>

        <HeroArchitectureOtherFrames washId={embedded ? undefined : otherFrameWashId} />

        <g data-part="rf0">
          <g className="home-architecture-frame" data-entity="reality-frame">
            <circle className="home-architecture-frame-zone" cx={F.x} cy={F.y} r={R.frame} fill={embedded ? undefined : `url(#${surfacePrefix}-frame-rim)`} />
            {embedded ? (
              <>
                <circle className="home-architecture-frame-wash" cx={F.x} cy={F.y} r={R.frame} fill={`url(#${frameWashId})`} />
                <rect className="home-architecture-grid" x={F.x - R.frame} y={F.y - R.frame} width={R.frame * 2} height={R.frame * 2} fill={`url(#${gridId})`} clipPath={`url(#${frameClipId})`} />
                <circle className="home-architecture-frame-bezel" cx={F.x} cy={F.y} r={R.frame - 3} />
                <circle className="home-architecture-frame-well" cx={F.x} cy={F.y} r={R.frame - 9} />
                <g className="home-architecture-coordinate-axis" clipPath={`url(#${frameClipId})`}>
                  <line x1={F.x - R.frame} y1="412" x2={F.x + R.frame} y2="412" />
                  <line x1="162" y1={F.y - R.frame} x2="162" y2={F.y + R.frame} />
                  <line x1="308" y1={F.y - R.frame} x2="308" y2={F.y + R.frame} />
                </g>
                <g className="home-architecture-polar-scale">
                  {POLAR_TICKS.map(({ angle, major, x1, y1, x2, y2 }) => (
                    <line key={angle} data-major={major || undefined} x1={x1} y1={y1} x2={x2} y2={y2} />
                  ))}
                </g>
              </>
            ) : (
              <g aria-hidden="true" pointerEvents="none">
                <circle className="home-architecture-recess" cx={F.x} cy={F.y} r={R.frame - 7} fill={`url(#${surfacePrefix}-frame-plane)`} />
                <circle className="home-architecture-recess-well" cx={F.x} cy={F.y} r={R.frame - 7} fill={`url(#${frameDepthId})`} />
                {/* Dormant unrendered lattice across the rest of RF₀: not the whole Frame renders per event. */}
                <rect className="home-architecture-latent-grid" x={F.x - R.frame} y={F.y - R.frame} width={R.frame * 2} height={R.frame * 2} fill={`url(#${gridId})`} clipPath={`url(#${frameClipId})`} />
                <circle className="home-architecture-frame-bezel" cx={F.x} cy={F.y} r={R.frame - 3.5} />
                <circle className="home-architecture-frame-well" cx={F.x} cy={F.y} r={R.frame - 10} />
                <g className="home-architecture-coordinate-axis" clipPath={`url(#${frameClipId})`}>
                  <line x1={F.x - R.frame} y1="340" x2={F.x + R.frame} y2="340" />
                  <line x1="188" y1={F.y - R.frame} x2="188" y2={F.y + R.frame} />
                  <line x1="292" y1={F.y - R.frame} x2="292" y2={F.y + R.frame} />
                </g>
                <g className="home-architecture-polar-scale">
                  {POLAR_TICKS.map(({ angle, major, x1, y1, x2, y2 }) => (
                    <line key={angle} data-major={major || undefined} x1={x1} y1={y1} x2={x2} y2={y2} />
                  ))}
                </g>
              </g>
            )}
            <circle className="home-architecture-frame-boundary" cx={F.x} cy={F.y} r={R.frame} />
            <g data-entity="avatar" data-avatar="other">
              <HeroArchitectureAvatar x={144} y={396} scale={.48} secondary />
            </g>
            {/* Active on-demand rendered slice: both the living body and its immediate physical surroundings. */}
            <g className="home-architecture-rendered-slice">
              <rect className="home-architecture-slice-glow" x="188" y="340" width="104" height="102" rx="15" fill={`url(#${sliceGlowId})`} />
              <rect className="home-architecture-slice-box" x="188" y="340" width="104" height="102" rx="15" />
              <rect className="home-architecture-slice-inset" x="191.5" y="343.5" width="97" height="95" rx="12" aria-hidden="true" />
              {/* Viewport render reticles marking selective rendering inside RF₀. */}
              <path
                className="home-architecture-slice-reticles"
                d="M188 357V346Q188 340 194 340H205M275 340H286Q292 340 292 346V357M188 425V436Q188 442 194 442H205M275 442H286Q292 442 292 436V425"
                aria-hidden="true"
              />
              {/* Rendered physical ground, spatial perspective ribs, and horizon alongside the living body. */}
              <ellipse className="home-architecture-frame-floor home-architecture-slice-floor" cx="240" cy="421" rx="39" ry="8.5" aria-hidden="true" />
              <path
                className="home-architecture-slice-perspective"
                d="M209 424L224 415.5M240 429.2V414.5M271 424L256 415.5"
                aria-hidden="true"
              />
              <path className="home-architecture-slice-world" d="M200 416Q220 408 240 414T280 411" aria-hidden="true" />
              <g data-entity="avatar" data-avatar="primary">
                <HeroArchitectureAvatar x={240} y={388} scale={.65} />
              </g>
            </g>
            <text className="home-architecture-small-label home-architecture-slice-label" x="240" y="465" textAnchor="middle">Rendered slice</text>
            <text className="home-architecture-micro-label home-architecture-desktop-detail" x="240" y="482" textAnchor="middle">
              {embedded ? "Body + physical" : "Body and surroundings"}
            </text>
          </g>
        </g>

        <g data-part="little-c">
          <g className="home-architecture-experiencer-stage">
          <HeroArchitectureExperiencers ids={ids} embedded={embedded} />
          </g>
        </g>

        <g className="home-architecture-process-loops" aria-hidden="true">
          <g className="home-architecture-process-loop-stage" data-loop="outer" data-part={embedded ? undefined : "big-c"}>
            {/* SVG markers don't receive clicks. Extend Big C's target under the whole arrowhead. */}
            {embedded
              ? <path className="home-architecture-process-loop-halo" d={OUTER_LOOP} />
              : <circle cx={B.x} cy={B.y} r={OUTER_RADIUS} strokeWidth="32" pointerEvents="stroke" />}
            <path
              className="home-architecture-process-loop home-architecture-process-loop--outer"
              {...(embedded ? { d: OUTER_LOOP } : OUTER_ARC)}
              markerEnd={`url(#${ids.outerLoopArrowId})`}
            />
            {!embedded && (
              <path
                className="home-architecture-process-carrier home-architecture-process-carrier--outer"
                d={OUTER_ARC.d}
                pathLength={700}
                pointerEvents="none"
              />
            )}
          </g>
          <g className="home-architecture-process-loop-stage" data-loop="inner" data-part={embedded ? undefined : "little-c"} transform={C1_TRANSFORM}>
            {embedded && <path className="home-architecture-process-loop-halo" d={INNER_LOOP} />}
            <path
              className="home-architecture-process-loop home-architecture-process-loop--inner"
              {...(embedded ? { d: INNER_LOOP } : INNER_ARC)}
              markerEnd={`url(#${ids.innerLoopArrowId})`}
            />
            {!embedded && (
              <path
                className="home-architecture-process-carrier home-architecture-process-carrier--inner"
                d={INNER_ARC.d}
                pathLength={700}
                pointerEvents="none"
              />
            )}
          </g>
        </g>

        <HeroArchitectureLabels embedded={embedded} />
      </svg>
      {!embedded && (
        <figcaption className="home-architecture-field-note">
          The surrounding field shows <a href="#possibility-field">T × E</a> (Speculation), the conditions in which Big C emerged. Select a layer to explore.
        </figcaption>
      )}
    </figure>
  );
}

export default HeroArchitecture;
