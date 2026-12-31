import { expect, type Page } from "@playwright/test";

/** Every public route, as a route-under-test plus a human name for the report. */
export const PUBLIC_ROUTES = [
  { path: "/", name: "home" },
  { path: "/academy", name: "academy" },
  { path: "/doctrine/big-c", name: "concept page" },
  { path: "/applied", name: "applied" },
  { path: "/join", name: "join" },
  { path: "/support", name: "support" },
  { path: "/studio", name: "studio" },
  { path: "/book/digital-organism-theory", name: "book landing" },
  { path: "/book/digital-organism-theory/copy", name: "free PDF" },
  { path: "/book/digital-organism-theory/preface", name: "book section" },
  { path: "/about", name: "about" },
  { path: "/essays", name: "essays" },
  { path: "/blog", name: "blog" },
  { path: "/readers", name: "reader list" },
  { path: "/privacy", name: "privacy" },
  { path: "/terms", name: "terms" },
] as const;

/**
 * Noise the dev server emits that says nothing about product health.
 * Keep this list short — anything added here is a blind spot.
 */
const IGNORED_CONSOLE = [
  /favicon/i,
  /manifest\.json/i,
  /service ?worker/i,
  /sw\.js/i,
  /Download the React DevTools/i,
  /\[vite\]/i,
  // This suite runs the frontend alone, so orchestrator calls are expected to
  // fail. That the pages still render is the point, not an accident to hide.
  /:8000/,
  /\/v1\//,
  /net::ERR_FAILED/,
];

export function collectPageProblems(page: Page) {
  const problems: string[] = [];

  page.on("console", (message) => {
    if (message.type() !== "error") return;
    const text = message.text();
    const sourceUrl = message.location().url;
    if (
      IGNORED_CONSOLE.some(
        (pattern) => pattern.test(text) || pattern.test(sourceUrl),
      )
    )
      return;
    problems.push(`console: ${text}`);
  });

  page.on("pageerror", (error) => {
    problems.push(`pageerror: ${error.message}`);
  });

  return problems;
}

/**
 * A page that scrolls sideways is broken on every phone, but reads fine on the
 * desktop the author used. 1px of slack absorbs sub-pixel layout rounding.
 */
export async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => {
    const doc = document.documentElement;
    return { scrollWidth: doc.scrollWidth, clientWidth: doc.clientWidth };
  });
  expect(
    overflow.scrollWidth,
    `document scrolls sideways: ${overflow.scrollWidth}px of content in ${overflow.clientWidth}px`,
  ).toBeLessThanOrEqual(overflow.clientWidth + 1);
}

export function htmlAttribute(page: Page, name: string) {
  return page.evaluate((attr) => document.documentElement.getAttribute(attr), name);
}

export function cssVariable(page: Page, name: string) {
  return page.evaluate(
    (variable) =>
      getComputedStyle(document.documentElement).getPropertyValue(variable).trim(),
    name,
  );
}

export async function openAppearancePanel(page: Page) {
  await page.getByRole("button", { name: "Appearance settings" }).click();
  const panel = page.locator(".appearance-panel");
  await expect(panel).toBeVisible();
  return panel;
}

/**
 * WCAG 2.2 A/AA checks with axe-core (the checker Green Elephant runs). Scoped to
 * a region when given, so a page's new work can be held to the standard before
 * every older surface is. Reports each violation with the elements it found.
 */
export async function expectNoAxeViolations(page: Page, include?: string) {
  await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
  const violations = await page.evaluate(async (scope) => {
    const axe = (window as unknown as { axe: { run: (context: unknown, options: unknown) => Promise<{ violations: { id: string; impact: string; help: string; nodes: { target: string[] }[] }[] }> } }).axe;
    const result = await axe.run(scope ? { include: [scope] } : document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] },
    });
    return result.violations.map((violation) => `${violation.impact} ${violation.id}: ${violation.help} — ${violation.nodes.slice(0, 4).map((node) => node.target.join(" ")).join(", ")}`);
  }, include ?? null);
  expect(violations).toEqual([]);
}

/**
 * Read the sealed edition instead of the one the site ships with (ADR-0073).
 * Numbered claims, folded passages and numbered equations are features of the
 * Reader that only the sealed edition's text exercises, so their tests pin it.
 */
export async function readSealedEdition(page: Page) {
  await page.route("**/manuscript-6/manifest.json", route => route.fulfill({ status: 404, contentType: "text/plain", body: "" }));
}
