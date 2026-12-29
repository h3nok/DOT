import { expect, test } from "@playwright/test";

const words = Array.from({ length: 60 }, (_, index) => `Paragraph ${index + 1} of a letter that is long enough to scroll.`).join("\n\n");
const catalog = [{ work_id: "awork_1", work_slug: "letter", address: "a-letter", former_addresses: ["an-earlier-title"], title: "A letter", summary: "Its summary.", kind: "essay", release_number: 1, released_at: "2026-12-20T09:00:00Z", withdrawn_at: null }];
const piece = { delivery: { address: "a-letter", released_at: "2026-12-20T09:00:00Z", manifest: { title: "A letter", summary: "Its summary.", release: { number: 1 }, revision: { content_hash: "h" }, claims: [], presentation: { format: "letter", series: "", cover: null, levels: [], concepts: [] } } }, body: words };

test.beforeEach(async ({ page }) => {
  // The service refuses everyone; the site still has its own copies (ADR-0068).
  await page.route("**/v1/**", route => route.fulfill({ status: 429, json: { error: "Rate limit exceeded" } }));
  await page.route("**/stored/writing.json", route => route.fulfill({ json: catalog }));
  await page.route("**/stored/writing/awork_1-1.json", route => route.fulfill({ json: piece }));
  await page.route("**/stored/site-content.json", route => route.fulfill({ json: {} }));
});

test("a letter and the blog still read when the service turns readers away", async ({ page }) => {
  for (const name of ["a-letter", "awork_1", "an-earlier-title"]) {
    await page.goto(`/writing/${name}`);
    await expect(page.getByRole("heading", { level: 1, name: "A letter" })).toBeVisible();
    await expect(page.getByText("Paragraph 60 of a letter")).toBeAttached();
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
  await page.goto("/blog");
  await expect(page.getByRole("link", { name: /A letter/ }).first()).toHaveAttribute("href", "/writing/a-letter");
  await expect(page.getByRole("alert")).toHaveCount(0);
});

test("the menu button leaves the words alone while a phone reader moves down", async ({ page, isMobile }) => {
  await page.goto("/writing/a-letter");
  await expect(page.getByRole("heading", { level: 1, name: "A letter" })).toBeVisible();
  const menu = page.locator(".site-nav");
  await expect(menu).toHaveCSS("opacity", "1");
  await page.evaluate(() => window.scrollTo(0, 900));
  await expect(menu).toHaveCSS("opacity", isMobile ? "0" : "1");
  await page.evaluate(() => window.scrollTo(0, 700));
  await expect(menu).toHaveCSS("opacity", "1");
  await page.getByRole("button", { name: "Open menu", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Menu", exact: true })).toBeVisible();
});

test("the text fills the screen while a reader moves down Book One, and its bar comes back when asked for", async ({ page }) => {
  await page.goto("/book/digital-organism-theory/the-painting");
  const bar = page.locator(".reading-bar");
  await expect(page.locator(".book-prose p").first()).toBeVisible();
  await expect(bar).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 1400));
  await expect(bar).not.toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 1100));
  await expect(bar).toBeInViewport();
  await page.evaluate(() => window.scrollTo(0, 1800));
  await expect(bar).not.toBeInViewport();
  // The keyboard still reaches what is out of sight, and reaching it brings it back.
  const contents = page.getByRole("button", { name: "Open book contents" });
  await page.locator(".book-prose a, .book-prose button").first().focus();
  for (let steps = 0; steps < 12 && !(await contents.evaluate((node) => node === document.activeElement)); steps += 1) await page.keyboard.press("Shift+Tab");
  await expect(contents).toBeFocused();
  await expect(bar).toBeInViewport();
});

test("a line keeps its length in characters when the reader enlarges the type", async ({ page, isMobile }) => {
  test.skip(isMobile, "A phone's line is the width of the phone.");
  const line = async () => page.locator(".book-prose > p").nth(1).evaluate((node) => node.getBoundingClientRect().width / parseFloat(getComputedStyle(node).fontSize));
  await page.goto("/essays/amm-ai-will-not-kill-you");
  await expect(page.locator(".book-prose p").first()).toBeVisible();
  const standard = await line();
  const title = (await page.locator(".post-title").boundingBox())!;
  const text = (await page.locator(".book-prose").first().boundingBox())!;
  expect(Math.abs(title.x - text.x)).toBeLessThan(1);
  await page.evaluate(() => document.documentElement.style.setProperty("--reading-scale", "1.26"));
  expect(Math.abs((await line()) - standard)).toBeLessThan(0.5);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
});
