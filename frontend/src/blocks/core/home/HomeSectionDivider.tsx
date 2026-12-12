import { ArrowDown } from "lucide-react";
import type { ReactNode } from "react";

export function HomeSectionDivider({ href, children, layer }: {
  href: string;
  children: ReactNode;
  layer?: string;
}) {
  return (
    <a href={href} className="home-section-divider" data-next-layer={layer} data-reveal>
      <span className="home-section-divider__label">
        <span>{children}</span>
        <ArrowDown aria-hidden="true" />
      </span>
    </a>
  );
}
