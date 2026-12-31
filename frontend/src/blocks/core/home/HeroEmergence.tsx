import { useId } from "react";
import growth from "./emergence.avif";
import settled from "./emergence-still.webp";

type Entrance = {
  phase: "waiting" | "ready" | "still";
  reveal: () => void;
  finish: () => void;
};

/**
 * A single pass of the trailer's text-free simulation, initiated by a single
 * seed dot condensing and dropping from the T × E background field into Big C.
 * The monochrome art supplies light only; the page supplies ink, contours,
 * reading-corridor clarity, labels, and links. The receiving loop in the last
 * frame sits beneath Little c.
 */
export function HeroEmergence({ phase, reveal, finish }: Entrance) {
  const id = useId().replaceAll(":", "");
  const still = phase === "still";
  return (
    <g className="home-architecture-emergence" aria-hidden="true" pointerEvents="none">
      <defs>
        <filter id={`ink-${id}`} colorInterpolationFilters="sRGB">
          <feColorMatrix
            type="matrix"
            values="0 0 0 0 0
                    0 0 0 0 0
                    0 0 0 0 0
                    0 1.48 0 0 -0.042"
            result="filaments"
          />
          <feFlood floodColor="var(--emergence-ink)" />
          <feComposite in2="filaments" operator="in" />
        </filter>
        <radialGradient id={`edge-${id}`}>
          <stop offset="0%" stopColor="white" />
          <stop offset="83%" stopColor="white" />
          <stop offset="94%" stopColor="white" stopOpacity="0.48" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`corridor-${id}`}>
          <stop offset="0%" stopColor="black" stopOpacity="0.52" />
          <stop offset="60%" stopColor="black" stopOpacity="0.2" />
          <stop offset="100%" stopColor="black" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`spark-${id}`}>
          <stop offset="0%" stopColor="white" />
          <stop offset="74%" stopColor="white" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <radialGradient id={`seed-aura-${id}`}>
          <stop offset="0%" stopColor="var(--emergence-ink)" stopOpacity="0.46" />
          <stop offset="52%" stopColor="var(--emergence-ink)" stopOpacity="0.16" />
          <stop offset="100%" stopColor="var(--emergence-ink)" stopOpacity="0" />
        </radialGradient>
        <linearGradient id={`wake-${id}`} x1="348" y1="20" x2="348" y2="352" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="var(--architecture-origin)" stopOpacity="0" />
          <stop offset="36%" stopColor="var(--architecture-origin)" stopOpacity="0.34" />
          <stop offset="100%" stopColor="var(--emergence-ink)" stopOpacity="0.76" />
        </linearGradient>
        <mask id={`field-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="700" height="700">
          <circle cx="348" cy="352" r="298" fill={`url(#edge-${id})`} />
          {/* Feather filament density gently behind interior typography corridors. */}
          <ellipse cx="348" cy="108" rx="78" ry="34" fill={`url(#corridor-${id})`} />
          <ellipse cx="362" cy="232" rx="56" ry="34" fill={`url(#corridor-${id})`} />
          <ellipse cx="490" cy="250" rx="76" ry="36" fill={`url(#corridor-${id})`} />
          <ellipse cx="490" cy="515" rx="88" ry="44" fill={`url(#corridor-${id})`} />
        </mask>
        {!still && (
          <mask id={`ignite-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="700" height="700">
            <circle className="home-architecture-ignition-wave" cx="502.3" cy="398.2" r="560" fill={`url(#spark-${id})`} />
          </mask>
        )}
      </defs>
      <g mask={`url(#field-${id})`}>
        <g className="home-architecture-emergence-bloom" mask={still ? undefined : `url(#ignite-${id})`}>
          <image
            x="-35" y="-19" width="744" height="744"
            filter={`url(#ink-${id})`}
            href={still ? settled : growth}
            onLoad={still ? undefined : reveal}
            onError={still ? undefined : finish}
          />
        </g>
      </g>
      {!still && (
        <g className="home-architecture-seed-stage">
          <line
            className="home-architecture-seed-wake"
            x1="348" y1="20" x2="348" y2="352"
            stroke={`url(#wake-${id})`}
            pathLength="1"
          />
          <circle className="home-architecture-seed-ripple" cx="348" cy="352" r="88" />
          <circle className="home-architecture-seed-ripple home-architecture-seed-ripple--outer" cx="348" cy="352" r="198" />
          <path
            className="home-architecture-seed-bridge"
            d="M348 352C394 388 454 412 502.3 398.2"
            pathLength="1"
          />
          <g className="home-architecture-seed-dot">
            <circle className="home-architecture-seed-halo" cx="348" cy="352" r="19" fill={`url(#seed-aura-${id})`} />
            <circle className="home-architecture-seed-ring" cx="348" cy="352" r="6.4" />
            <circle className="home-architecture-seed-core" cx="348" cy="352" r="3.3" />
            <circle className="home-architecture-seed-pin" cx="348" cy="352" r="1.15" />
          </g>
          <circle className="home-architecture-seed-spark" cx="502.3" cy="398.2" r="5.4" />
        </g>
      )}
    </g>
  );
}
