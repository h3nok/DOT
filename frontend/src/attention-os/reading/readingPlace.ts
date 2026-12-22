/*
 * Moving between views without losing the reader's place. Everything here reads the page as it
 * stands; nothing is stored or sent (L9).
 */

import { openEnclosingDepth } from "../reader/openEnclosingDepth";

export const holdsStill = () =>
  (typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches) ||
  document.documentElement.dataset.motion === "still" ||
  document.documentElement.dataset.organism === "off";

/** A shared motion token as a number of milliseconds. */
export function motionTime(token: "--motion-base" | "--motion-slow"): number {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  const time = Number.parseFloat(value) || 0;
  return /[\d.]s$/.test(value) ? time * 1000 : time;
}

/** Bring the block that holds a manuscript offset near the top, and put the keyboard and a screen reader there too. */
export function readFrom(article: HTMLElement, from: number): void {
  // The nearest block that begins at or before the place. Notes stand at the end of the page, away from where they were written.
  const at = (candidate: HTMLElement) => Number(candidate.dataset.from);
  const block = [...article.querySelectorAll<HTMLElement>("[data-from]")]
    .filter((candidate) => at(candidate) <= from && !candidate.closest("[data-footnotes]"))
    .reduce<HTMLElement | null>((nearest, candidate) => (nearest && at(nearest) > at(candidate) ? nearest : candidate), null);
  if (!block) return;
  openEnclosingDepth(block);
  window.scrollTo({ top: window.scrollY + block.getBoundingClientRect().top - window.innerHeight * 0.2, behavior: "auto" });
  if (!block.hasAttribute("tabindex")) {
    block.tabIndex = -1;
    block.addEventListener("blur", () => block.removeAttribute("tabindex"), { once: true });
  }
  block.focus({ preventScroll: true });
}

const onScreen = (box: DOMRect) => box.height > 0 && box.bottom > 0 && box.top < window.innerHeight;

/** Where each marked sentence on the screen sits now, by its place in the piece. */
export function linePlaces(lines: readonly (Element | undefined)[]): ReadonlyMap<number, number> {
  const places = new Map<number, number>();
  lines.forEach((line, index) => {
    const box = line?.getBoundingClientRect();
    if (box && onScreen(box)) places.set(index, box.top);
  });
  return places;
}

/** Each line slides from its height in the piece to its height in the list, once; the others appear. */
export function gatherLines(lines: readonly HTMLElement[], before: ReadonlyMap<number, number>): void {
  if (holdsStill()) return;
  const duration = motionTime("--motion-slow");
  const easing = getComputedStyle(document.documentElement).getPropertyValue("--motion-ease").trim() || "ease-out";
  if (!duration) return;
  lines.forEach((line, index) => {
    const box = line.getBoundingClientRect();
    if (typeof line.animate !== "function" || !onScreen(box)) return;
    const from = before.get(index);
    line.animate(
      from === undefined ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: `translateY(${from - box.top}px)` }, { transform: "none" }],
      { duration, easing, fill: "backwards" },
    );
  });
}
