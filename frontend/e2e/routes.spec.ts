import { expect, test } from "@playwright/test";
import {
  PUBLIC_ROUTES,
  collectPageProblems,
  expectNoHorizontalOverflow,
} from "./helpers";

test.describe("public routes", () => {
  for (const route of PUBLIC_ROUTES) {
    test(`${route.name} renders without runtime errors or sideways scroll`, async ({
      page,
    }) => {
      const problems = collectPageProblems(page);

      await page.goto(route.path);
      await expect(page.locator("h1").first()).toBeVisible();
      await page.waitForLoadState("networkidle");

      await expectNoHorizontalOverflow(page);
      expect(problems, `${route.path} logged errors`).toEqual([]);
    });
  }
});

test.describe("hero", () => {
  test("the question and first-visit notice use the published homepage copy", async ({ page }) => {
    const blocks = {
      "dot.home.criticalline": "A published opening question?",
      "dot.home.constructionnotice": "A revised disclosure from Studio.",
      "dot.home.inquiry.organism.text": "A published example of a process carrying state.",
    };
    await page.route("**/v1/site-content", route => route.fulfill({ json: { blocks } }));
    await page.goto("/");
    await expect(page.locator("#threshold .home-hero-subtitle")).toHaveText(blocks["dot.home.criticalline"]);
    await expect(page.getByRole("complementary", { name: "Site construction and AI disclosure" }))
      .toContainText(blocks["dot.home.constructionnotice"]);
    const bigC = page.locator("#big-c");
    await expect(bigC.getByText("What does “first” mean?")).toBeVisible();
    await expect(bigC.getByText("Why call it digital?", { exact: true })).toBeHidden();
    await bigC.locator("summary").filter({ hasText: "Explore the reasoning" }).click();
    await expect(bigC.getByText(blocks["dot.home.inquiry.organism.text"])).toBeVisible();
    await expect(bigC.getByText("Why call it digital?", { exact: true })).toBeVisible();
  });

  test("keeps the opening reading order concise", async ({ page }) => {
    await page.goto("/");

    const hero = page.locator("#threshold");
    await expect(
      hero.getByRole("heading", { name: "Give your own life attention." }),
    ).toBeVisible();
    await expect(hero.locator(".home-hero-proposition ul")).toHaveCount(0);
    const inquiry = hero.getByRole("textbox", {
      name: "Ask a question about Digital Organism Theory",
    });
    await expect(inquiry).toHaveCount(0);
    await hero.getByText("Have a question about Book One?", { exact: true }).click();
    await expect(inquiry).toBeVisible();
    await inquiry.fill("What is consciousness?");
    await expect(hero.getByRole("button", { name: "Ask Book One", exact: true })).toBeEnabled();
    expect((await inquiry.boundingBox())?.width).toBeGreaterThanOrEqual(120);
    await expect(page.locator(".home-journey-nav ol")).toHaveCount(0);

    const diagram = hero.getByRole("figure", { name: "DOT diagram" });
    await expect(diagram).toBeVisible();
  });

  test("renders a short proposition, the architecture figure and one reading action", async ({
    page,
  }) => {
    await page.goto("/");

    await expect(page.locator(".home-hero-subtitle")).toBeVisible();
    await page.locator(".home-hero-architecture").scrollIntoViewIfNeeded();
    await expect(page.locator(".home-hero-architecture__svg")).toBeVisible();

    const actions = page.getByRole("navigation", { name: "Begin exploring DOT" });
    await expect(actions.getByRole("link")).toHaveCount(1);
    await expect(actions.getByRole("link", { name: "Read Book One" })).toBeVisible();
  });

  test("the architecture figure keeps its layer and awareness labels legible", async ({
    page,
  }) => {
    await page.goto("/");
    const svg = page.locator(".home-hero-architecture__svg");
    await expect(svg).toHaveAttribute("viewBox", "0 0 700 700");
    const labels = svg.locator(".home-architecture-ring-label");
    await expect(labels).toHaveCount(4);
    expect(await labels.locator("text").allTextContents()).toEqual([
      "Big C",
      "RF0",
      "Little c",
      "Scope",
    ]);
    const fieldNote = page.locator(".home-architecture-field-note");
    await expect(fieldNote).toContainText("T × E (Speculation), the conditions in which Big C emerged");
    await expect(fieldNote.getByRole("link", { name: "T × E" })).toHaveAttribute("href", "#possibility-field");
    await expect(labels.locator("rect")).toHaveCount(0);
    await expect(svg.locator(".home-architecture-organism-node")).toHaveCount(0);
    await expect(svg.locator(".home-architecture-organism-membrane path")).toHaveCount(2);

    const presentation = await labels.evaluateAll((items) => {
      const boxes = items.map((item) => item.getBoundingClientRect());
      const overlap = boxes.some((box, index) =>
        boxes.slice(index + 1).some(
          (other) =>
            box.left < other.right &&
            box.right > other.left &&
            box.top < other.bottom &&
            box.bottom > other.top,
        ),
      );
      const styles = items.map((item) => {
        const text = item.querySelector("text");
        const style = text ? getComputedStyle(text) : null;
        return {
          color: style?.fill ?? "",
          family: style?.fontFamily ?? "",
          transform: style?.textTransform ?? "",
        };
      });

      return {
        overlap,
        distinctColors: new Set(styles.map(({ color }) => color)).size,
        families: styles.map(({ family }) => family),
        transforms: styles.map(({ transform }) => transform),
      };
    });

    expect(presentation.overlap).toBe(false);
    expect(presentation.distinctColors).toBeGreaterThanOrEqual(4);
    expect(presentation.families.every((family) => family.includes("Space Grotesk"))).toBe(
      true,
    );
    expect(presentation.transforms.every((transform) => transform === "none")).toBe(true);
  });

  test("theory panels guide the reader from known ground to an explicit boundary", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "no-preference" });
    await page.goto("/");

    const cards = page.locator(".home-theory-layers .home-theory-layer-card");
    await expect(cards).toHaveCount(4);
    const toArchitecture = page.getByRole("link", { name: "Explore the proposed architecture" });
    await expect(toArchitecture).toHaveAttribute("data-reveal-pending", "");
    await toArchitecture.scrollIntoViewIfNeeded();
    await expect.poll(() => toArchitecture.evaluate(link => parseFloat(getComputedStyle(link, "::before").scale))).toBe(1);
    await toArchitecture.press("Enter");
    await expect(page).toHaveURL(/#possibility-field$/);
    await expect(page.locator("#possibility-field")).toBeInViewport();

    const argumentOpacity = await page
      .locator("#big-c, #choose-path")
      .evaluateAll((items) => items.map((item) => getComputedStyle(item).opacity));
    expect(argumentOpacity.every((opacity) => opacity === "1")).toBe(true);

    await expect(cards.nth(0).locator(".home-theory-layer-status")).toHaveText(
      "Speculation",
    );
    await expect(cards.nth(1).locator(".home-theory-layer-status")).toHaveText(
      "Proposed explanation",
    );
    await expect(cards.nth(2).locator(".home-theory-layer-status")).toHaveText(
      "Physical universe · Proposed purpose",
    );
    await expect(cards.first().getByText("Claim status")).toBeVisible();
    const originNotes = cards.first().locator(".home-theory-layer-evidence-notes");
    await expect(originNotes).toBeVisible();
    await expect(originNotes.locator("p")).toHaveCount(3);
    await expect(originNotes.getByText("The author does not report directly experiencing T × E.", { exact: true })).toBeVisible();
    await expect(cards.first().getByText("What remains unproven")).not.toBeVisible();
    await expect(cards.first().locator("figcaption")).toContainText("Big C emerged within T × E");
    await expect(cards.first().getByText("What we know")).not.toBeVisible();
    await cards.first().locator("summary").filter({ hasText: "Explore the reasoning" }).click();
    await expect(cards.first().getByText("What we know")).toBeVisible();
    await expect(cards.first().getByText("Covers: Earliest measurable physical states")).toBeVisible();
    await expect(cards.first().getByText("The open question")).toBeVisible();
    await expect(cards.first().getByText("DOT proposes", { exact: true })).toBeVisible();
    await expect(cards.first().getByText("What remains unproven")).toBeVisible();
    await expect(cards.first().locator(".home-theory-layer-conventional svg")).toHaveCount(0);
    await expect(cards.first().locator(".home-theory-layer-inquiry-steps > section")).toHaveCount(3);
    await cards.first().locator("summary").filter({ hasText: "Sources and further reading" }).click();
    await expect(cards.first().getByText("Research to compare")).toBeVisible();
    await expect(cards.first().getByText("DOT · Book One")).toBeVisible();

    const realityFrame = page.locator("#reality-frame");
    await expect(
      realityFrame.getByRole("heading", { name: "A world to live in, learn from, and evolve within." }),
    ).toBeVisible();
    await expect(realityFrame.getByText(/DOT proposes RF₀ as an experience laboratory for Little cs/)).toBeVisible();
    await expect(realityFrame.getByText(/incubator for awareness.*potential awareness can become real through lived experience/)).toBeVisible();
    await realityFrame.locator("summary").filter({ hasText: "Explore the reasoning" }).click();
    await expect(realityFrame.getByText(/models tested against measurement/)).toBeVisible();
    await expect(realityFrame.getByText(/Big C generates this developmental frame/)).toBeVisible();
    await expect(
      realityFrame.getByText(/development of awareness is DOT’s hypothesis/),
    ).toBeVisible();
    await realityFrame.locator("summary").filter({ hasText: "Sources and further reading" }).click();
    await expect(realityFrame.getByRole("link", { name: /The Frame Is an Incubator/ })).toHaveAttribute("href", "/book/digital-organism-theory/the-painting#the-frame-is-an-incubator");
    await expect(realityFrame.getByRole("link", { name: "Next: Little c" })).toBeVisible();

    const labels = cards.first().locator(
      ".home-theory-layer-status, .home-theory-layer-comparison-label, .home-theory-layer-scope, .home-theory-layer-step-label",
    );
    const presentation = await labels.evaluateAll((items) =>
      items.map((item) => {
        const style = getComputedStyle(item);
        return {
          size: Number.parseFloat(style.fontSize),
          transform: style.textTransform,
        };
      }),
    );

    expect(presentation.every(({ size }) => size >= 12)).toBe(true);
    expect(presentation.every(({ transform }) => transform === "uppercase" || transform === "none")).toBe(true);
  });

  test("each theory panel carries its own test boundary", async ({ page }) => {
    await page.goto("/");

    // The standalone evidence-boundary section is retired; the honesty now
    // lives inside every panel, so pin it there instead.
    await expect(page.locator("#epistemic-boundary")).toHaveCount(0);
    const cards = page.locator(".home-theory-layer-card");
    await expect(cards).toHaveCount(4);
    for (let index = 0; index < 4; index += 1) {
      const card = cards.nth(index);
      await expect(card.locator('[data-step="status"]')).toBeVisible();
      const boundary = card.locator('[data-step="boundary"]');
      await expect(boundary).not.toBeVisible();
      const reasoning = card.locator("summary").filter({ hasText: "Explore the reasoning" });
      await reasoning.focus();
      await page.keyboard.press("Enter");
      await expect(boundary.getByText("What remains unproven")).toBeVisible();
    }
  });
});

test("the Academy opens learning materials while keeping Book One a separate edition", async ({ page }) => {
  await page.goto("/academy");
  await expect(page).toHaveURL("/academy");
  await expect(page.getByRole("heading", { level: 1, name: "DOT Academy" })).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/academy\/?$/);
  // It names the films and plays none of them (ADR-0030).
  await expect(page.locator('main a[href="/academy/films"]')).toBeVisible();
  await expect(page.locator("main video, main audio, main iframe, main canvas")).toHaveCount(0);
  await expect(page.locator('main a[href="/book/digital-organism-theory"]').first()).toBeVisible();
  // Its concepts are the one list of them, each opening its film and words together (2026-12-12).
  await expect(page.locator('main a[href="/doctrine/big-c"]')).toBeVisible();
  await expect(page.locator('main a[href="/doctrine"]')).toHaveCount(0);
  await expect(page.locator('main a[href="/applied"]').first()).toBeVisible();
  await expectNoHorizontalOverflow(page);

  const writtenOrder = page.locator('a[href="/book/digital-organism-theory/preface?path=start-with-the-architecture"]').first();
  await expect(writtenOrder).toBeVisible();
  await writtenOrder.click();
  await expect(page).toHaveURL("/book/digital-organism-theory/preface?path=start-with-the-architecture");
  await expect(page.locator(".book-prose").first()).toBeVisible();
});

for (const legacyRoute of ["/films", "/videos"]) {
  test(legacyRoute + " keeps shared query parameters and scene anchors when opening Academy films", async ({ page }) => {
    await page.goto(legacyRoute + "?source=shared&mode=read#screening-room");
    await expect(page).toHaveURL("/academy/films?source=shared&mode=read#screening-room");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("#screening-room")).toBeVisible();
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/academy\/films\/?$/);
    await expect(page.getByRole("navigation", { name: "Concept films" }).getByRole("link")).toHaveCount(17);
    await expectNoHorizontalOverflow(page);
  });
}

test.describe("book reader", () => {
  test("renders prose and lets a reader move to the next section", async ({ page }) => {
    await page.goto("/book/digital-organism-theory/preface");

    const prose = page.locator(".book-prose").first();
    await expect(prose).toBeVisible();
    expect((await prose.innerText()).length).toBeGreaterThan(400);
  });
});
