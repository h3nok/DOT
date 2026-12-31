import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow, openAppearancePanel } from "./helpers";
import AMM from "../src/content/amm.json" with { type: "json" };

test.beforeEach(async ({ page }) => {
  await page.route("**/v1/academy/delivery/catalog*", route => route.fulfill({ json: [] }));
  await page.route("**/v1/readers/status", route => route.fulfill({ json: { available: false } }));
});

test("each part's artwork and reading button share a destination and clear interaction feedback", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/amm/editions#amm-chapters");
  const chapter = page.getByRole("link", { name: "Start with Chapter One", exact: true });
  const part = page.locator(".amm-part").filter({ has: chapter });
  const art = part.locator("img");
  await expect(chapter).toBeVisible();
  expect(await part.locator('.amm-part-art').getAttribute('href')).toBe(await chapter.getAttribute('href'));
  if (await page.evaluate(() => matchMedia("(hover: hover) and (pointer: fine)").matches)) {
    // A lazy image that loads late shifts the layout from under the pointer; hover once it has settled.
    await art.scrollIntoViewIfNeeded();
    await expect.poll(() => art.evaluate((image: HTMLImageElement) => image.complete && image.naturalWidth > 0)).toBe(true);
    await art.hover();
    await expect.poll(() => art.evaluate(node => new DOMMatrix(getComputedStyle(node).transform).m42)).toBeLessThan(-4);
    await page.mouse.move(0, 0);
    await expect(art).toHaveCSS("transform", "none");
  }
  await page.keyboard.press("Tab");
  await chapter.focus();
  await expect(chapter).toHaveCSS("outline-style", "solid");
  await expect(chapter).toHaveCSS("outline-width", "2px");
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Chapter One: The Leech" })).toBeVisible();
  await page.goto("/amm/editions");
  const edition = page.getByRole("link", { name: "Read Chapter Three", exact: true });
  await edition.click();
  await expect(page.getByRole("heading", { level: 1, name: "Chapter Three: The Host and the Infection" })).toBeVisible();
});

test("the figures page reaches each screen by keyboard and leads back to Chapter Two", async ({ page }) => {
  await page.goto("/amm/figures");
  const share = page.locator("#wealth").getByRole("button", { name: AMM.model.shareAction });
  await share.focus();
  await expect(share).toHaveCSS("outline-style", "solid");
  await page.locator("#housing").scrollIntoViewIfNeeded();
  await expect(page.locator("#housing")).toBeInViewport();
  await expectNoHorizontalOverflow(page);
  await expect(page.getByRole("link", { name: AMM.power.figuresBack, exact: true })).toHaveAttribute("href", "/essays/amm-book-chapter-two-the-anatomy-of-dominance");
});

test("each chapter on the home opens by keyboard and shows its focus", async ({ page }) => {
  await page.goto("/amm");
  const chapter = page.locator("#amm-chapter-4 .amm-chapter-link");
  await chapter.focus();
  await expect(chapter).toHaveCSS("outline-style", "solid");
  await page.keyboard.press("Enter");
  await expect(page.getByRole("heading", { level: 1, name: "Chapter Four: Authorship Without Dominance" })).toBeVisible();
});

for (const mode of ["reduced motion", "Hold still"] as const) {
  test(`${mode} keeps interaction feedback visible without moving artwork`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: mode === "reduced motion" ? "reduce" : "no-preference" });
    await page.goto("/amm");
    await expect(page.locator("#amm-title")).toBeVisible();
    if (mode === "Hold still") {
      const panel = await openAppearancePanel(page);
      await panel.getByRole("switch", { name: "Hold the page still" }).click();
      await page.keyboard.press("Escape");
    }
    await expect(page.locator("html")).toHaveAttribute("data-motion", "still");
    const hero = page.locator(".amm-feature img");
    await hero.hover();
    await expect(hero).toHaveCSS("transform", "none");
    await expect(hero).toHaveCSS("transition-duration", "0s");
    await page.goto("/amm/editions#amm-chapters");
    const part = page.locator(".amm-part").first();
    await part.locator("img").hover();
    await expect(part.locator("img")).toHaveCSS("transform", "none");
    await expect(part.locator(".amm-path-art")).toHaveCSS("animation-name", "none");
    await page.goto("/amm/figures#housing");
    await expect(page.locator("#housing-title")).toBeVisible();
    await expectNoHorizontalOverflow(page);
  });
}

for (const still of [false, true]) {
  test(`an action answers hover and focus cleanly without underlines${still ? ", and without movement when held still" : ""}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: still ? "reduce" : "no-preference" });
    await page.goto("/amm");
    const action = page.locator(".amm-hero-actions .amm-button.amm-hero-thesis-link");
    await expect(action).toHaveAccessibleName(AMM.model.thesisAction);
    await expect(action).toHaveAttribute("href", "#amm-thesis");
    await expect(action).toHaveAccessibleDescription("");
    await expect(action.locator(".dot-way[data-leads=down]")).toBeVisible();
    const chapter = page.locator(".amm-hero-threshold .amm-button");
    await expect(chapter).toHaveAccessibleName(AMM.heroAction);
    await expect(chapter).toHaveAttribute("href", AMM.introduction.route);
    await expect(chapter).toHaveAccessibleDescription(/^\d+ min$/);
    await expect(chapter.locator(".dot-way[data-leads=on]")).toBeVisible();
    const rest = await action.evaluate(node => {
      const s = getComputedStyle(node);
      return {
        decoration: s.textDecorationLine,
        afterContent: getComputedStyle(node, "::after").content,
        moves: s.transitionDuration !== "0s",
      };
    });
    expect(rest).toEqual({ decoration: "none", afterContent: "none", moves: !still });
    await action.hover();
    await expect(action).toHaveCSS("text-decoration-line", "none");
    await page.keyboard.press("Tab");
    await action.focus();
    await expect(action).toHaveCSS("outline-style", "solid");
    await expect(action).toHaveCSS("outline-width", "2px");
    await expect(action).toHaveCSS("text-decoration-line", "none");
  });
}

test("the opening action is whole on a phone's first screen, with the browser's own bars showing", async ({ page, isMobile }) => {
  test.skip(!isMobile, "A phone's question.");
  await page.setViewportSize({ width: 390, height: 664 });
  await page.goto("/amm");
  const action = page.locator('.amm-hero-actions .dot-button[data-size="lead"]');
  await expect(action).toHaveCount(1);
  await expect(action).toHaveAccessibleName(AMM.model.thesisAction);
  await expect(action.locator(".dot-button__asks")).toHaveCount(0);
  await expect(page.locator(".amm-hero-threshold .amm-button")).toHaveAccessibleDescription(/^\d+ min$/);
  await expect(page.locator(".amm-hero-visual img").first()).toBeVisible();
  const box = (await action.boundingBox())!;
  // Browsers report fractions of a pixel: 55.99997 is 56.
  expect(Math.round(box.height)).toBeGreaterThanOrEqual(56);
  expect(Math.round(box.y + box.height)).toBeLessThanOrEqual(664);
  // The way down the page is the same primitive, and says it stays on this page.
  await expect(page.locator(".amm-hero-thesis-link .dot-way")).toHaveAttribute("data-leads", "down");
});

test("the first-visit notice leaves both ways in and all six articles clear", async ({ page }) => {
  await page.goto("/amm");
  const notice = (await page.locator(".site-construction-notice").boundingBox())!;
  for (const way of [".amm-hero-actions .amm-hero-thesis-link", ".amm-hero-threshold .amm-button", ".amm-hero-visual .amm-art-disclosure"]) {
    const box = (await page.locator(way).boundingBox())!;
    const apart = box.x + box.width <= notice.x || notice.x + notice.width <= box.x || box.y + box.height <= notice.y || notice.y + notice.height <= box.y;
    expect(apart, `${way} is clear of the notice`).toBe(true);
  }
  await page.locator(".amm-hero-thesis-link").click();
  await expect(page.locator("#amm-thesis-title")).toBeInViewport();
  await expect(page.locator("#amm-thesis .amm-article")).toHaveCount(6);
  await expect(page.locator(".site-construction-notice")).not.toBeInViewport();
});
