import type { ReactNode } from "react";

import { useReadingDown } from "./useReadingDown";
import "./reading-bar.css";

/**
 * The bar over a text: where you are and what you can open. It keeps its place in the page and steps
 * out of the way while the reader moves down, so the whole screen is the text. It comes back on the
 * way up, at either end, when the keyboard reaches it, and while something it opened is still open.
 */
export function ReadingBar({ className = "", children }: { className?: string; children: ReactNode }) {
  const away = useReadingDown();
  return <header className={`reading-bar ${className}`.trim()} data-away={away || undefined}>{children}</header>;
}
