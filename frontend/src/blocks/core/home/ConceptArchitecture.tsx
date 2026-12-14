import { useId } from "react";
import { ARCHITECTURE_RADII as R, BIG_C_CENTRE as B, FRAME_CENTRE as F, LOCAL_CENTRE as C } from "./architectureGeometry";
import { ArchitectureSurfaceDefs } from "./ArchitectureSurfaceDefs";
import { HeroArchitectureAvatar } from "./HeroArchitectureExperiencers";

type Layer = "origin" | "big-c" | "reality-frame" | "little-c";

/** The shared relationships remain fixed while the selected concept is emphasized. */
export function ConceptArchitecture({ layer }: { layer: Layer }) {
  const surfacePrefix = `${useId().replaceAll(":", "")}-concept-surface`;
  const focused = layer === "little-c";
  const arrowId = `${surfacePrefix}-arrow`;
  return (
    <svg className="home-concept-architecture" data-focus={layer} viewBox={focused ? "65 180 565 435" : "0 0 700 700"} aria-hidden="true">
      <defs>
        <ArchitectureSurfaceDefs idPrefix={surfacePrefix} />
        <marker id={arrowId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M1 1L8 5L1 9" className="home-concept-arrowhead" />
        </marker>
      </defs>
      <g data-active={layer === "origin"} className="home-concept-contour" />
      <g data-active={layer === "big-c"} className="home-concept-contour">
        {!focused && <circle className="home-architecture-surface" cx={B.x} cy={B.y} r={R.bigC} fill={`url(#${surfacePrefix}-big-c)`} stroke={`url(#${surfacePrefix}-rim)`} filter={`url(#${surfacePrefix}-shadow)`} />}
      </g>
      <g data-active={layer === "reality-frame"} className="home-concept-contour" data-entity="reality-frame">
        <circle className="home-concept-frame-plane" cx={F.x} cy={F.y} r={R.frame} fill={`url(#${surfacePrefix}-frame-rim)`} />
        <circle className="home-architecture-recess" cx={F.x} cy={F.y} r={R.frame - 6} fill={`url(#${surfacePrefix}-frame-plane)`} />
        <rect className="home-concept-rendered-slice" x={F.x - 44} y={F.y - 44} width="88" height="88" rx="14" />
        <g data-entity="avatar"><HeroArchitectureAvatar x={F.x} y={F.y} scale={0.86} /></g>
      </g>
      <g data-active={layer === "little-c"} className="home-concept-contour">
        <path className="home-concept-pipe-wall" d="M284 358C336 349 394 335 444 327M284 384C336 374 394 358 444 349" />
        <path className="home-concept-exchange" d="M292 367C342 358 394 343 436 334" data-flow="reality-stream" markerEnd={`url(#${arrowId})`} />
        <path className="home-concept-exchange home-concept-exchange--intent" d="M436 343C394 352 342 368 294 377" data-flow="embodied-action" markerEnd={`url(#${arrowId})`} />
        {focused && <path className="home-concept-stream-callout" d="M398 272L402 329" />}
        <circle className="home-architecture-surface" data-entity="little-c" cx={C.x} cy={C.y} r={R.local} fill={`url(#${surfacePrefix}-local)`} stroke={`url(#${surfacePrefix}-rim)`} filter={`url(#${surfacePrefix}-shadow)`} />
        <circle cx={C.x} cy={C.y} r={R.core} className="home-concept-node" />
        <path className="home-concept-exchange" d={focused ? "M490 388V426M490 454V479" : "M490 390V479"} data-flow="access-update" markerStart={`url(#${arrowId})`} markerEnd={`url(#${arrowId})`} />
        <rect className="home-concept-frame-plane" x="416" y="488" width="148" height="68" rx="12" fill={`url(#${surfacePrefix}-canvas)`} data-entity="canvas" />
        <path className="home-concept-secondary" d="M430 540Q447 530 464 540T498 540T532 540" />
      </g>
      <g className="home-concept-labels">
        {!focused && <text className="home-concept-label" x="348" y="172" textAnchor="middle">Big C</text>}
        {layer !== "origin" && <>
          <text className="home-concept-label home-concept-label--world" x={F.x} y="294" textAnchor="middle">RF₀</text>
          <text className="home-concept-label home-concept-label--local" x={focused ? 496 : C.x} y={focused ? "274" : "223"} textAnchor="middle">Little c</text>
        </>}
        {(layer === "reality-frame" || focused) && <text className="home-concept-label home-concept-label--detail" x={F.x} y="446" textAnchor="middle">Rendered slice</text>}
        {focused && <>
          <text className="home-concept-label home-concept-label--flow" x="396" y="238" textAnchor="middle">
            <tspan x="396">Reality</tspan><tspan x="396" dy="25">Stream</tspan>
          </text>
          <text className="home-concept-label home-concept-label--flow home-concept-label--intent" x="490" y="447" textAnchor="middle">Intent</text>
          <text className="home-concept-label home-concept-label--canvas" x="490" y="520" textAnchor="middle">Canvas</text>
        </>}
      </g>
    </svg>
  );
}
