import { expect, test, type Page } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow } from "./helpers";

const PIECE = "https://dotheory.org/writing/an-open-letter/";
const filler = (name: string) => Array.from({ length: 14 }, (_, index) => `${name} paragraph ${index + 1} holds enough words to take up its own place on the page, so that a passage further down begins well below the fold.`).join("\n\n");
const body = `${filler("Opening")}\n\nNobody ever taught us how to look back at one another.\n\n${filler("Closing")}`;

async function serve(page: Page) {
  await page.route("**/v1/academy/delivery/works/*", (route) => route.fulfill({ json: {
    address: "an-open-letter", released_at: "2026-12-23T20:39:37Z", body_ref: "academy/letter.md",
    manifest: { title: "An open letter", summary: "What it is about.", release: { number: 1 }, revision: { content_hash: "x" }, claims: [], presentation: { format: "letter", series: "", cover: null, levels: [], concepts: [] } },
  } }));
  await page.route("**/v1/academy/delivery/body/academy/letter.md", (route) => route.fulfill({ contentType: "text/markdown", body }));
}
/** What the page put on the clipboard, without asking the browser for permission to read it. */
async function watchClipboard(page: Page) {
  await page.addInitScript(() => {
    const copied: string[] = [];
    Object.assign(window, { copied });
    Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText: async (text: string) => { copied.push(text); } } });
  });
  return () => page.evaluate(() => (window as unknown as { copied: string[] }).copied);
}

test("a reader passes on a piece, or one passage of it, and nothing is contacted until they choose", async ({ page }) => {
  await serve(page);
  const copied = await watchClipboard(page);
  const outside: string[] = [];
  page.on("request", (request) => { if (/facebook|linkedin|whatsapp|wa\.me|x\.com|twitter/.test(new URL(request.url()).hostname)) outside.push(request.url()); });

  // An id still opens the piece, and the address bar shows the name to share.
  await page.goto("/writing/awork_1");
  await expect(page.getByRole("heading", { level: 1, name: "An open letter" })).toBeVisible();
  await expect(page).toHaveURL(/\/writing\/an-open-letter$/);
  await expect(page.getByText("December 23, 2026")).toBeVisible();

  const share = page.getByRole("button", { name: "Share: An open letter" });
  await expect(share).toHaveCount(2);
  await share.first().click();
  const panel = page.getByRole("dialog", { name: "Share this piece" });
  await expect(panel).toBeVisible();
  await expect(panel).toHaveCSS("text-transform", "none");
  await expectNoAxeViolations(page, ".share-panel");
  await panel.getByRole("button", { name: "Copy link" }).click();
  await expect(panel.getByRole("button", { name: "Link copied" })).toBeVisible();
  expect(await copied()).toEqual([PIECE]);
  await page.keyboard.press("Escape");
  await expect(panel).toHaveCount(0);
  await expect(share.first()).toBeFocused();

  const passage = page.getByText("Nobody ever taught us how to look back at one another.");
  await passage.scrollIntoViewIfNeeded();
  await passage.evaluate((node) => { const range = document.createRange(); range.selectNodeContents(node); const selection = getSelection()!; selection.removeAllRanges(); selection.addRange(range); });
  const offer = page.getByRole("group", { name: "Share the selected passage" });
  await expect(offer).toBeVisible();
  await expect(offer).toBeInViewport({ ratio: 1 });
  await expectNoAxeViolations(page, ".passage-offer");
  await expectNoHorizontalOverflow(page);
  await offer.getByRole("button", { name: "Copy link" }).click();
  await expect.poll(async () => (await copied()).length).toBe(2);
  const link = (await copied())[1];
  expect(link.startsWith(`${PIECE}#passage-`)).toBe(true);
  expect(outside).toEqual([]);

  // Whoever opens the link arrives at those words.
  await page.goto(`/writing/an-open-letter${new URL(link).hash}`);
  await expect(passage).toBeInViewport({ ratio: 1 });
  await expect(passage).toBeFocused();
  await expect(page.getByText(/has since changed/)).toHaveCount(0);
});

test("book chapters and concepts can be shared from where they begin", async ({ page }) => {
  const copied = await watchClipboard(page);
  await page.goto("/book/digital-organism-theory/preface");
  const chapter = page.locator(".book-chapter-header__meta").getByRole("button", { name: /^Share/ });
  await chapter.click();
  await page.getByRole("dialog", { name: "Share this piece" }).getByRole("button", { name: "Copy link" }).click();
  await expect.poll(copied).toEqual(["https://dotheory.org/book/digital-organism-theory/preface/"]);
  await expectNoHorizontalOverflow(page);
  await page.goto("/doctrine/fear-gating");
  await page.getByRole("navigation", { name: "Breadcrumb" }).getByRole("button", { name: /^Share/ }).click();
  await expect(page.getByRole("dialog", { name: "Share this piece" }).getByText("dotheory.org/doctrine/fear-gating")).toBeVisible();
  await expectNoAxeViolations(page, ".concept-page-trail");
  await expectNoHorizontalOverflow(page);
});
