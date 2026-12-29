import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The reading controls, guarded at the source.
 *
 * `--reading-scale` once had no effect on chapter prose above 640px: the only
 * `font-size` for `.book-prose p` lived inside `@media (max-width: 640px)`,
 * among grid rules for the chapter nav plane. Headings scaled, body text did
 * not, and the phone was set larger than the desktop — the tell that the rules
 * had been written into whichever block happened to be open.
 *
 * No unit test could catch it: jsdom evaluates neither media queries nor the
 * cascade, so this reads the stylesheet the way the earlier gate reads source
 * for forbidden mechanisms. It is coarse on purpose — it asks only whether the
 * declaration exists outside any `@media`, which is the exact property that was
 * missing.
 */

const CSS = readFileSync(join(process.cwd(), "src/index.css"), "utf8");

/** Declarations sitting at the top level, with every `@media` block removed. */
function unconditional(css: string): string {
  const out: string[] = [];
  let depth = 0;
  let skipping = false;
  let skipDepth = 0;

  for (const line of css.split("\n")) {
    const opens = (line.match(/\{/g) ?? []).length;
    const closes = (line.match(/\}/g) ?? []).length;

    if (!skipping && /@media/.test(line)) {
      skipping = true;
      skipDepth = depth;
    }
    if (!skipping) out.push(line);

    depth += opens - closes;
    if (skipping && depth <= skipDepth) skipping = false;
  }
  return out.join("\n");
}

describe("reading controls reach the prose", () => {
  const base = unconditional(CSS);

  it("sizes chapter body text at every width, not only on a phone", () => {
    // The rule the Size control multiplies. Scoped to a width, it silently
    // stops working on the screens most reading happens on.
    const rule = /\.book-prose p,\s*\n\s*\.book-prose li \{[^}]*font-size:[^;]*--reading-scale/;
    expect(rule.test(base)).toBe(true);
  });

  it("leaves line-height to the Leading control", () => {
    // `.book-prose > p:first-child` outranks `html[data-leading="…"]
    // .book-prose p`, so a line-height here pins the opening paragraph of every
    // chapter and Leading stops moving it.
    const firstChild = /\.book-prose > p:first-child,[\s\S]{0,160}?\{([^}]*)\}/.exec(base);
    expect(firstChild, "first-child sizing rule is missing").not.toBeNull();
    expect(firstChild![1]).not.toMatch(/line-height/);
  });
});

/**
 * One size and one measure (ADR-0071). The line is counted in characters, so a reader who enlarges the
 * type, or opens the page on a larger screen, keeps a line the eye can return from.
 */
describe("the reading page", () => {
  const appearance = readFileSync(join(process.cwd(), "src/organism/appearance.css"), "utf8");
  const piece = readFileSync(join(process.cwd(), "src/attention-os/piece/piece.css"), "utf8");

  it("counts every line length in characters of the reader's own type", () => {
    const measures = [...appearance.matchAll(/--reading-measure:\s*([^;]+);/g)].map((match) => match[1]);
    expect(measures).toHaveLength(3);
    for (const measure of measures) expect(measure).toMatch(/^calc\(var\(--reading-size\) \* \d+\)$/);
  });

  it("never sets the type smaller on a larger screen", () => {
    const fits = [...appearance.matchAll(/width >= [\d.]+rem\) \{ html \{ --reading-fit: ([\d.]+)/g)].map((match) => Number(match[1]));
    expect(fits.length).toBeGreaterThan(2);
    expect(fits).toEqual([...fits].sort((a, b) => a - b));
  });

  it("keeps the title and the text on one left edge", () => {
    expect(piece).toMatch(/\.post-heading \{[^}]*max-width: var\(--reading-measure\)/);
    expect(piece).toMatch(/\.post-reading-column \{[^}]*max-width: var\(--reading-measure\)/);
  });
});
