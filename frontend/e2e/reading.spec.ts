import { expect, test, type Page } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow } from "./helpers";
import AMM from "../src/content/amm.json" with { type: "json" };

const long = Array.from({ length: 9 }, (_, index) => `Fixture sentence ${index + 1} holds enough ordinary words to make a paragraph that is longer than one quiet screen.`).join(" ");
const body = [
  "A first paragraph opens the fixture. ==The first line is marked==, and its qualifier stays.",
  long,
  "**Hypothesis:** ==A marked hypothesis keeps its label.== The paragraph goes on.",
  "## A second part",
  "==One line stands alone.==",
  "> **Said and done**\n>\n> **Said:** The promise.\n>\n> **Done:** The practice.",
  "> **Ask yourself**\n>\n> What would change this?",
  "A closing paragraph with ==a last marked phrase== inside it.",
  "## References",
  "[1] A fixture source.",
].join("\n\n");

async function open(page: Page, text = body, series: string | null = AMM.series) {
  await page.route("**/v1/academy/delivery/works/marked", (route) => route.fulfill({ json: {
    manifest: { title: "Reading fixture", summary: "A fixture.", release: { number: 1 }, revision: { content_hash: "x" }, claims: [], presentation: { format: "letter", series, cover: null, levels: [], concepts: [] } },
    body_ref: "academy/marked.md",
  } }));
  await page.route("**/v1/academy/delivery/body/academy/marked.md", (route) => route.fulfill({ contentType: "text/markdown", body: text }));
  await page.goto("/writing/marked");
  await expect(page.getByRole("heading", { name: "Reading fixture" })).toBeVisible();
}

test("a marked piece folds to its lines, opens them, and unfolds for a link", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await expect(page.locator(".reading-article .key-line").first()).toHaveCSS("background-clip", "text");
  await expect(page.getByText("==")).toHaveCount(0);
  await expectNoAxeViolations(page, ".reading-views");
  await page.getByRole("radio", { name: "Key lines" }).check();
  const lines = page.locator(".key-lines");
  await expect(lines.locator("[data-line]")).toHaveText(["The first line is marked, and its qualifier stays.", "A marked hypothesis keeps its label.", "One line stands alone.", "A closing paragraph with a last marked phrase inside it."]);
  await expect(lines.getByText("Hypothesis", { exact: true })).toBeVisible();
  await expect(page.locator(".reading-article")).toHaveAttribute("hidden", "until-found");
  await lines.getByRole("button", { name: "The first line is marked" }).click();
  await expect(lines.getByText("A first paragraph opens the fixture.")).toBeVisible();
  await expectNoAxeViolations(page, ".reading-views");
  await expectNoHorizontalOverflow(page);
  await page.evaluate(() => { window.location.hash = "#a-second-part"; });
  await expect(page.locator(".reading-article")).not.toHaveAttribute("hidden");
  await expect(page.locator("#a-second-part")).toBeInViewport();
});

test("one thought at a time moves by key, stops at the end, and Back keeps the reader on the piece", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.getByRole("button", { name: "One thought at a time" }).click();
  const view = page.getByRole("dialog", { name: "Reading fixture, one thought at a time" });
  await expect(view).toBeVisible();
  await expectNoAxeViolations(page, ".one-thought");
  for (let step = 0; step < 20 && !(await view.getByRole("heading", { name: "That is the whole piece." }).isVisible()); step += 1) {
    const { clipped, steps } = await view.evaluate((node) => {
      const text = node.querySelector(".one-thought-page")!;
      return { clipped: text.scrollWidth - text.clientWidth, steps: node.querySelector(".one-thought-steps")!.getBoundingClientRect().bottom - window.innerHeight };
    });
    expect(clipped).toBeLessThanOrEqual(0);
    expect(steps).toBeLessThanOrEqual(0);
    await page.keyboard.press("ArrowRight");
  }
  await expect(view.getByRole("heading", { name: "That is the whole piece." })).toBeFocused();
  await view.getByRole("button", { name: "Show the key lines" }).click();
  await expectNoAxeViolations(page, ".one-thought");
  await page.goBack();
  await expect(view).toHaveCount(0);
  await expect(page).toHaveURL(/\/writing\/marked$/);
  await expect(page.locator(".reading-article p", { hasText: "A closing paragraph" })).toBeFocused();
});

test("folding moves once, then rests, and the full text comes back in one step", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await open(page);
  await page.getByRole("radio", { name: "Key lines" }).check();
  await expect(page.locator(".key-lines")).toBeVisible();
  await expect.poll(() => page.evaluate(() => document.querySelector(".key-lines")!.getAnimations({ subtree: true }).filter((motion) => motion.playState === "running").length)).toBe(0);
  await page.getByRole("radio", { name: "Full text" }).check();
  await expect(page.locator(".key-lines")).toHaveCount(0);
  await expect(page.locator(".reading-article")).toBeVisible();
});

test("what the reader remembers is not saved or sent, and the notice never covers the lines", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  const notice = page.getByRole("complementary", { name: "Site construction and AI disclosure" });
  await expect(notice).toHaveCSS("position", "static");
  const sent: string[] = [];
  page.on("request", (request) => sent.push(`${request.url()} ${request.postData() ?? ""}`));
  await page.getByLabel(/Say it in your own words/).fill("private-recall-words");
  await page.getByRole("button", { name: "Show the key lines" }).click();
  await page.getByRole("button", { name: "One line stands alone." }).click();
  await expect(page.locator(".held-line")).toBeFocused();
  expect(sent.join("\n")).not.toContain("private-recall-words");
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }) + location.href)).not.toContain("private-recall-words");
});

const ink = (page: Page, selector: string) => page.locator(selector).first().evaluate((node) => getComputedStyle(node).webkitTextFillColor);

test("a printed piece shows its words in either light, whichever view is open", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark" });
  await open(page);
  await page.getByRole("button", { name: "One thought at a time" }).click();
  await expect(page.locator(".one-thought")).toBeVisible();
  await page.emulateMedia({ media: "print", colorScheme: "dark" });
  await expect(page.locator(".one-thought-ground")).toBeHidden();
  await expect(page.locator(".one-thought")).toBeHidden();
  expect(await ink(page, ".reading-article .key-line")).toBe("rgb(167, 53, 36)");
  expect(await ink(page, ".book-editorial-form > p:nth-child(2)")).toBe("rgb(0, 0, 0)");
  await page.evaluate(() => { document.documentElement.dataset.contrast = "high"; });
  expect(await ink(page, ".reading-article .key-line")).toBe("rgb(0, 0, 0)");
});

test("the marked words stay visible in a dark forced palette", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce", colorScheme: "dark", forcedColors: "active" });
  await open(page);
  await page.getByRole("button", { name: "Show the key lines" }).click();
  const ground = await page.evaluate(() => { const probe = document.body.appendChild(document.createElement("i")); probe.style.color = "Canvas"; const color = getComputedStyle(probe).color; probe.remove(); return color; });
  for (const place of [".reading-article .key-line", ".recall-line .key-line"]) expect(await ink(page, place)).not.toBe(ground);
  await page.getByRole("radio", { name: "Key lines" }).check();
  expect(await ink(page, ".key-lines .key-line")).not.toBe(ground);
});

const wide = `| ${Array.from({ length: 18 }, (_, index) => `Column number ${index + 1}`).join(" | ")} |\n|${" --- |".repeat(18)}\n| ${Array.from({ length: 18 }, () => "A long enough cell").join(" | ")} |`;

test("a wide table moves sideways without turning the passage", async ({ page, isMobile }) => {
  await page.setViewportSize({ width: 412, height: 839 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, [wide, ...Array.from({ length: 6 }, (_, index) => `Fixture paragraph ${index + 1}.`)].join("\n\n"));
  await page.getByRole("button", { name: "One thought at a time" }).click();
  const view = page.locator(".one-thought");
  const table = view.getByRole("region", { name: "Scrollable table" });
  expect(await table.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeGreaterThan(100);
  await table.focus();
  await page.keyboard.press("ArrowRight");
  await expect(table).toBeVisible();
  await expect.poll(() => table.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0);
  if (!isMobile) return;
  const swipe = (selector: string) => page.locator(selector).first().evaluate((node) => {
    const touch = (clientX: number) => new Touch({ identifier: 1, target: node, clientX, clientY: 300 });
    node.dispatchEvent(new TouchEvent("touchstart", { bubbles: true, touches: [touch(300)], changedTouches: [touch(300)] }));
    node.dispatchEvent(new TouchEvent("touchend", { bubbles: true, touches: [], changedTouches: [touch(120)] }));
  });
  await swipe(".one-thought .book-table-scroll td");
  await expect(view.getByText("1 of 7", { exact: true })).toBeVisible();
  await swipe(".one-thought-steps p");
  await expect(view.getByText("2 of 7", { exact: true })).toBeVisible();
});

test("a link in One thought is followed once, and Back returns to the piece", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const pieces = ["See [the second part](#a-second-part) and [about](/about).", ...Array.from({ length: 6 }, (_, index) => `Fixture paragraph ${index + 1}.`), "## A second part", "It ends."].join("\n\n");
  await page.goto("/blog");
  await open(page, pieces);
  const view = page.locator(".one-thought");
  await page.getByRole("button", { name: "One thought at a time" }).click();
  await view.getByRole("link", { name: "the second part" }).click();
  await expect(view).toHaveCount(0);
  await expect(page).toHaveURL(/#a-second-part$/);
  await expect(page.locator("#a-second-part")).toBeInViewport();
  await page.getByRole("button", { name: "One thought at a time" }).click();
  await view.getByRole("link", { name: "about" }).click();
  await expect(page).toHaveURL(/\/about$/);
  await page.goBack();
  await expect(page.getByRole("heading", { name: "Reading fixture" })).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/\/writing\/marked$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/blog$/);
});

test("the keyboard always lands on what a button opened", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.getByRole("button", { name: "Show the key lines" }).press("Enter");
  await expect(page.getByText("The lines the author marked.")).toBeFocused();
  await page.getByRole("button", { name: "One thought at a time" }).click();
  const view = page.locator(".one-thought");
  const onward = view.getByRole("button", { name: "Continue to “A second part”" });
  for (let step = 0; step < 12 && !(await onward.isVisible()); step += 1) await view.getByRole("button", { name: "Next" }).click();
  await onward.press("Enter");
  await expect(view.locator(".one-thought-words")).toBeFocused();
  await expect(view.locator('[aria-live="polite"]')).toContainText("One line stands alone.");
  // The second half of a double click must not reach what stood under Close.
  await view.getByRole("button", { name: "Close" }).dblclick();
  await expect(view).toHaveCount(0);
  await expect(page).toHaveURL(/\/writing\/marked$/);
});

test("reading on lands on the passage, not on a note or a closed fold", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, ["A ==first line== here.[^a]", "[^a]: A footnote written beside its paragraph.", "A ==second line== here.", "::: depth Detail\n\nA ==third line== inside the fold.\n\n:::", "The end."].join("\n\n"));
  await expect(page.locator(".recall + section[data-footnotes], [data-footnotes] .recall")).toHaveCount(1);
  for (const [line, passage] of [["A second line here.", "A second line here."], ["A third line inside the fold.", "A third line inside the fold."]]) {
    await page.getByRole("radio", { name: "Key lines" }).check();
    await page.locator(".key-lines").getByRole("button", { name: line }).click();
    await page.getByRole("button", { name: "Read on from here" }).click();
    await expect(page.locator(".reading-article p", { hasText: passage })).toBeFocused();
    await expect(page.locator(".reading-article p", { hasText: passage })).toBeInViewport();
  }
});

test("doubled text keeps to the page, and a callout typed on one line keeps its words", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page, ["A ==hypothesis== and its ==incomprehensibility==.", "Another ==marked line== here.", "The ==last one== here.", "> **Said and done**\n> They said they valued the staff. They cut the pay."].join("\n\n"), null);
  await expect(page.locator('[data-editorial-form="said-and-done"]').getByText("They said they valued the staff.")).toBeVisible();
  await expect(page.locator('[data-editorial-form="said-and-done"]').getByText("Said and done")).toBeVisible();
  await page.addStyleTag({ content: "html { font-size: 200% !important; }" });
  await page.getByRole("radio", { name: "Key lines" }).check();
  await expectNoHorizontalOverflow(page);
});

async function studio(page: Page) {
  await page.route("**/v1/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/session")) return route.fulfill({ json: { user: { id: "owner", is_owner: true, role: "owner" } } });
    if (path.endsWith("/academy/workspace")) return route.fulfill({ json: { id: "space" } });
    if (path.endsWith("/spaces/space/works")) return route.fulfill({ json: [] });
    return route.fulfill({ status: 404 });
  });
  await page.goto("/studio/writing");
  await page.getByRole("button", { name: "Write a blank draft" }).click();
  return page.getByRole("textbox", { name: "Manuscript", exact: true });
}

test("the author marks a line and a callout in the Studio and sees both in Preview", async ({ page }) => {
  const editor = await studio(page);
  await editor.fill("First fixture sentence. Second fixture sentence.\n\nA definition for the fixture.");
  await editor.press("Control+Home");
  const marks = page.getByRole("group", { name: "Marks" });
  await marks.getByRole("button", { name: "Key line" }).click();
  await expect(editor.locator(".cm-key-line")).toHaveText("First fixture sentence.");
  await editor.press("Control+Shift+E");
  await expect(editor.locator(".cm-key-line")).toHaveCount(0);
  await editor.press("Control+Shift+E");
  await editor.press("Control+End");
  await marks.getByRole("button", { name: "Callout" }).click();
  await page.getByRole("menuitem", { name: /Working definition/ }).click();
  await expect(editor.locator(".cm-callout-label")).toHaveCount(1);
  await page.getByRole("button", { name: "Key lines", exact: true }).click();
  await expect(page.getByRole("region", { name: "Key lines" }).getByRole("button")).toHaveText(["First fixture sentence."]);
  await expectNoHorizontalOverflow(page);
  await page.getByRole("button", { name: "3. Preview" }).click();
  await expect(page.locator(".key-line")).toHaveText("First fixture sentence.");
  await expect(page.locator('[data-editorial-form="working-definition"]')).toContainText("A definition for the fixture.");
});

test("the marks appear beside chosen words anywhere in the editor, and only once they are chosen", async ({ page, isMobile }) => {
  test.skip(isMobile, "A phone selects words with its own handles.");
  const editor = await studio(page);
  await editor.fill(["- One item.", "- Two items.", "", ...Array.from({ length: 30 }, (_, index) => `Fixture paragraph number ${index + 1} here.\n`)].join("\n"));
  await page.locator(".cm-scroller").evaluate((node) => { node.scrollTop = 0; });
  await page.getByRole("textbox", { name: "Title", exact: true }).focus();
  const palette = page.getByRole("toolbar", { name: "Marks for the selection" });
  const box = async (words: string) => (await editor.locator(".cm-line", { hasText: words }).first().boundingBox())!;
  const first = await box("One item.");
  await page.mouse.move(first.x + 30, first.y + first.height / 2);
  await page.mouse.down();
  await page.mouse.move(first.x + 80, first.y + first.height / 2, { steps: 4 });
  await expect(palette).toHaveCount(0);
  await page.mouse.up();
  await expect(palette).toBeInViewport({ ratio: 1 });
  await expect(palette.getByRole("button", { name: "Large line" })).toBeDisabled();
  await page.getByRole("group", { name: "Marks" }).getByRole("button", { name: "Large line" }).click();
  await expect(page.getByRole("status").filter({ hasText: "A large line needs a paragraph of its own" })).toBeVisible();
  // The last line in view, close to the editor's lower edge.
  const edge = await page.locator(".cm-scroller").boundingBox().then((area) => Math.min(area!.y + area!.height, 900) - 30);
  await page.mouse.dblclick(first.x + 40, edge);
  await expect(palette).toBeInViewport({ ratio: 1 });
  await palette.getByRole("button", { name: "Key line" }).click();
  await expect(editor.locator(".cm-key-line")).toHaveCount(1);
  await expect(palette).toHaveCount(0);
});
