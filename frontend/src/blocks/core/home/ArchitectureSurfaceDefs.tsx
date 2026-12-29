export function ArchitectureSurfaceDefs({ idPrefix, homepage = false }: { idPrefix: string; homepage?: boolean }) {
  return (
    <>
      {/* Living surfaces only: RF₀ is structure, not a conscious organism. */}
      {["big-c", "local"].map((material) => (
        <radialGradient
          key={material}
          id={`${idPrefix}-${material}`}
          className="home-architecture-surface-gradient"
          data-material={material}
          cx={homepage ? "50%" : "32%"}
          cy={homepage ? "50%" : "26%"}
          fx="32%"
          fy="26%"
          r={homepage ? "51%" : "85%"}
        >
          <stop className="home-architecture-surface-light" offset="0%" />
          <stop className="home-architecture-surface-body" offset="38%" />
          <stop className="home-architecture-surface-turn" offset="76%" />
          <stop className="home-architecture-surface-shade" offset="100%" />
        </radialGradient>
      ))}
      {homepage && (
        <radialGradient id={`${idPrefix}-reflection`} className="home-architecture-reflection">
          <stop offset="0%" stopOpacity="0.6" />
          <stop offset="65%" stopOpacity="0.16" />
          <stop offset="100%" stopOpacity="0" />
        </radialGradient>
      )}
      <linearGradient id={`${idPrefix}-rim`} x1="0%" y1="0%" x2="75%" y2="100%">
        <stop className="home-architecture-rim-light" offset="0%" />
        <stop className="home-architecture-rim-mid" offset="46%" />
        <stop className="home-architecture-rim-shade" offset="78%" />
        <stop className="home-architecture-rim-light" offset="100%" stopOpacity="0.45" />
      </linearGradient>
      {/* The Frame has a bevel and a recessed plane, separate from the living surfaces. */}
      <linearGradient id={`${idPrefix}-frame-rim`} x1="11%" y1="6%" x2="84%" y2="94%">
        <stop className="home-architecture-frame-rim-light" offset="0%" />
        <stop className="home-architecture-frame-rim-body" offset="53%" />
        <stop className="home-architecture-frame-rim-shade" offset="100%" />
      </linearGradient>
      <radialGradient id={`${idPrefix}-frame-plane`} cx="50%" cy={homepage ? "50%" : "69%"} fy="69%" r={homepage ? "52%" : "73%"}>
        <stop className="home-architecture-frame-plane-light" offset="0%" />
        <stop className="home-architecture-frame-plane-body" offset="64%" />
        <stop className="home-architecture-frame-plane-shade" offset="100%" />
      </radialGradient>
      <linearGradient id={`${idPrefix}-canvas`} x1="0%" y1="0%" x2="10%" y2="100%">
        <stop className="home-architecture-canvas-light" offset="0%" />
        <stop className="home-architecture-canvas-shade" offset="100%" />
      </linearGradient>
      <filter
        id={`${idPrefix}-shadow`}
        x="-12%"
        y="-12%"
        width="124%"
        height="128%"
        colorInterpolationFilters="sRGB"
      >
        <feDropShadow className="home-architecture-surface-shadow" dx="0" dy="3" stdDeviation="1.5" floodColor="var(--foreground)" floodOpacity="0.1" />
      </filter>
    </>
  );
}
