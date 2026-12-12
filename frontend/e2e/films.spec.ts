import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow } from "./helpers";

type SoundProbeWindow = Window & { filmSoundProbe: { audio: number; contexts: number } };

test("concept films play silently, only when asked, and stop on their last frame", async ({ page }) => {
  await page.addInitScript(() => {
    const probe = { audio: 0, contexts: 0 };
    (window as SoundProbeWindow).filmSoundProbe = probe;
    const NativeAudio = window.Audio;
    window.Audio = function (src?: string) {
      probe.audio += 1;
      return new NativeAudio(src);
    } as typeof Audio;
    const NativeContext = window.AudioContext;
    window.AudioContext = class extends NativeContext {
      constructor(options?: AudioContextOptions) {
        super(options);
        probe.contexts += 1;
      }
    };
  });

  await page.goto("/doctrine/experience-loop");
  const film = page.locator(".concept-page-film .concept-film");
  await expect(film.getByRole("heading", { level: 1, name: "The Experience Loop" })).toBeVisible();
  await expect(page.locator("audio, video, iframe")).toHaveCount(0);

  const timeline = page.getByRole("slider", { name: "Seek timeline in seconds" });
  await expect(timeline).toHaveValue("0");
  await page.getByRole("button", { name: "Play film", exact: true }).click();
  await expect(page.getByRole("button", { name: "Pause film", exact: true })).toBeVisible();
  await expect.poll(async () => Number(await timeline.inputValue())).toBeGreaterThan(0.5);

  // Jump near the end: the film finishes on its own frame and stays on this concept.
  await page.getByRole("button", { name: "Pause film", exact: true }).click();
  await timeline.fill("15.5");
  await page.getByRole("button", { name: "Play film", exact: true }).click();
  await expect(page.getByRole("button", { name: "Play film", exact: true })).toBeVisible({ timeout: 5000 });
  await expect(timeline).toHaveValue("16");
  await expect(film.getByRole("heading", { level: 1, name: "The Experience Loop" })).toBeVisible();
  await expect(page).toHaveURL("/doctrine/experience-loop");

  const probe = await page.evaluate(() => (window as SoundProbeWindow).filmSoundProbe);
  expect(probe).toEqual({ audio: 0, contexts: 0 });
});

test("one concept, one page: the film owns the first screen, the concept in full and the way on follow (ADR-0030)", async ({ page }) => {
  await page.goto("/doctrine/big-c");
  const heading = page.getByRole("heading", { level: 1, name: "The Big C Hypothesis" });
  await expect(heading).toBeInViewport();
  await expect(page.locator(".concept-page-film .films-play-hero-btn")).toBeInViewport();
  // The concept's words sit below the film's screen, not beside it.
  const text = page.locator(".concept-page-text");
  const viewport = page.viewportSize()!;
  expect((await text.boundingBox())!.y).toBeGreaterThanOrEqual(viewport.height * 0.6);
  await text.scrollIntoViewIfNeeded();
  await expect(page.getByRole("heading", { level: 2, name: "The concept in full" })).toBeVisible();
  const next = page.getByRole("navigation", { name: "Continue" });
  await expect(next.getByRole("link", { name: /Read the passage/ })).toHaveAttribute("href", /\/book\/digital-organism-theory\//);
  await next.getByRole("link", { name: "Next: Little c" }).click();
  await expect(page).toHaveURL("/doctrine/little-c");
  await expect(page.getByRole("heading", { level: 1, name: "Little c" })).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await expectNoAxeViolations(page, "main");
});

test("film links already shared, and the old concept map address, still land", async ({ page }) => {
  await page.goto("/academy/films?concept=fear-gating#screening-room");
  await expect(page).toHaveURL("/doctrine/fear-gating");
  await expect(page.getByRole("heading", { level: 1, name: "The Fear-Gating Principle" })).toBeVisible();

  await page.goto("/doctrine");
  await expect(page).toHaveURL("/academy#academy-concepts");
  await expect(page.getByRole("heading", { level: 2, name: "Concepts" })).toBeInViewport();

  await page.goto("/academy/films");
  await page.getByRole("navigation", { name: "Concept films" }).getByRole("link", { name: /The Fear-Gating Principle/ }).click();
  await expect(page).toHaveURL("/doctrine/fear-gating");
});
