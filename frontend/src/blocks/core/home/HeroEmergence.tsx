import { useId } from "react";
import growth from "./emergence.avif";
import settled from "./emergence-still.webp";

type Entrance = {
  phase: "waiting" | "ready" | "still";
  reveal: () => void;
  finish: () => void;
};

/**
 * A single pass of the trailer's text-free simulation. The monochrome art
 * supplies light only. The page supplies the ink, contours, labels and links.
 * The receiving loop in the last frame sits beneath Little c.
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
                    0 1.45 0 0 -0.045"
            result="filaments"
          />
          <feFlood floodColor="var(--emergence-ink)" />
          <feComposite in2="filaments" operator="in" />
        </filter>
        <radialGradient id={`edge-${id}`}>
          <stop offset="89%" stopColor="white" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id={`field-${id}`} maskUnits="userSpaceOnUse" x="0" y="0" width="700" height="700">
          <circle cx="348" cy="352" r="298" fill={`url(#edge-${id})`} />
        </mask>
      </defs>
      <g mask={`url(#field-${id})`}>
        <image
          x="-35" y="-19" width="744" height="744"
          filter={`url(#ink-${id})`}
          href={still ? settled : growth}
          onLoad={still ? undefined : reveal}
          onError={still ? undefined : finish}
        />
      </g>
    </g>
  );
}
