/** The labels name model relationships and link to their existing explanations. */
export function HeroArchitectureLabels({ showOrigin = true }: { showOrigin?: boolean }) {
  return (
    <g className="home-architecture-ring-labels">
      {showOrigin && <g className="home-architecture-ring-label" data-layer="origin">
        <a href="#possibility-field" aria-label="T × E · Speculation — read about primordial Time and unformed information">
          <text x="348" y="26" textAnchor="middle">T × E<tspan className="home-architecture-label-you"> · Speculation</tspan></text>
        </a>
      </g>}
      <g className="home-architecture-ring-label" data-layer="big-c">
        <a href="#big-c" aria-label="Big C — read about the proposed conscious process">
          <text x="348" y="96" textAnchor="middle">Big C</text>
        </a>
      </g>
      <text className="home-architecture-small-label home-architecture-big-c-purpose" x="348" y="119" textAnchor="middle">
        Conscious organism
      </text>
      <g className="home-architecture-ring-label" data-layer="reality-frame">
        <a href="#reality-frame" aria-label="RF₀ — the physical universe, proposed as an experience laboratory">
          <text x="235" y="256" textAnchor="middle">RF<tspan className="home-architecture-label-subscript">0</tspan></text>
        </a>
      </g>
      <text className="home-architecture-small-label home-architecture-frame-purpose" x="235" y="298" textAnchor="middle">
        <tspan x="235">Experience</tspan><tspan x="235" dy="1.18em">laboratory</tspan>
      </text>
      <g className="home-architecture-ring-label" data-layer="little-c">
        <a href="#little-c" aria-label="Little c — the local experiencer, embodied through a living body">
          <text x="490" y="241" textAnchor="middle">Little c</text>
        </a>
      </g>
      <text className="home-architecture-small-label home-architecture-local-purpose" x="490" y="275" textAnchor="middle">
        Local experiencer
      </text>
      <g className="home-architecture-ring-label" data-layer="awareness-radius">
        <path className="home-architecture-awareness-callout" d="M550 387L567 404V413" />
        <text x="568" y="438" textAnchor="middle" aria-label="Local scope: available access and action">Scope</text>
      </g>
    </g>
  );
}
