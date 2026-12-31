import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./helpers";

// ADR-0073: the edition the site ships with is the author's manuscript, version 6.

test("readers get the author's manuscript by default, with its own contents", async ({ page }) => {
  await page.goto("/book/digital-organism-theory");
  await expect(page.getByText(/Corrected edition · V6/i).first()).toBeVisible();
  const contents = page.locator("#book-contents-title").locator("xpath=ancestor::section[1]");
  for (const title of ["Digital Organism Theory", "Closing", "The Tests", "Equation and Notation Guide", "Glossary", "References", "How This Book Was Made"]) {
    await expect(contents.getByText(title, { exact: true }).first()).toBeAttached();
  }
  await expect(contents.getByText("The Research Program", { exact: true })).toHaveCount(0);
  await expect(page.getByText("6 chapters · 9 sources")).toBeVisible();
  // The edition labels no claim levels and folds no passages, so the page does not say it does.
  await expect(page.getByText("How claims are labelled")).toHaveCount(0);
  await expect(page.getByText(/Technical passages are available/)).toHaveCount(0);

  await page.goto("/book/digital-organism-theory/preface");
  await expect(page.getByText("We all know that quiet but persistent feeling", { exact: false })).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("the manuscript shows its figures, sets its equations, and links each citation to its reference", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/book/digital-organism-theory/the-decoupling-principle");
  const figure = page.locator("#figure-avatar-canvas");
  await figure.scrollIntoViewIfNeeded();
  await expect(figure.locator(".book-figure__screen svg")).toBeVisible();
  await expect(page.locator("#figure-experience-loop")).toBeAttached();

  await page.goto("/book/digital-organism-theory/reality-frames");
  await expect(page.locator(".katex-display")).toHaveCount(6);
  await expect(page.locator(".katex-error")).toHaveCount(0);
  await expectNoHorizontalOverflow(page);

  await page.goto("/book/digital-organism-theory/references");
  await expect(page.getByText("Terminal Lucidity: A Review and a Case Collection", { exact: false })).toBeVisible();
});

test("a reading path skips a chapter this edition does not have, and its old address says so", async ({ page }) => {
  await page.goto("/book/digital-organism-theory/the-painting?path=start-where-you-live");
  const steps = page.locator('a[href*="path=start-where-you-live"]');
  await expect(steps.first()).toBeAttached();
  const targets = await steps.evaluateAll(links => links.map(link => link.getAttribute("href") ?? ""));
  expect(targets.some(href => href.includes("/the-research-program"))).toBe(false);

  await page.goto("/book/digital-organism-theory/the-research-program");
  await expect(page.getByText("This section is not part of the current edition.")).toBeVisible();
});
