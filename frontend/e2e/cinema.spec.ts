import { expect, test } from "@playwright/test";
import { expectNoAxeViolations, expectNoHorizontalOverflow } from "./helpers";

const PUBLISHED_WITNESS = {
  id: "cin_witness",
  slug: "the-missing-witness",
  version: 1,
  surface: "both",
  kind: "Visual essay",
  eyebrow: "DOT · AMM",
  title: "The Missing Witness",
  shortTitle: "The Missing Witness",
  lead: "How often have you said “Fine” because the real answer would take all evening?",
  description: "A visual essay about faith, power, and the quiet erosion of our capacity to care.",
  durationSeconds: 1164,
  width: 1920,
  height: 1080,
  posterUrl: "/cinema/the-missing-witness/poster.webp",
  posterAlt: "The Missing Witness — opening frame.",
  captionsUrl: "/cinema/the-missing-witness/captions.en.vtt",
  chaptersVttUrl: "/cinema/the-missing-witness/chapters.vtt",
  streamBaseUrl: "/__cinema/films/the-missing-witness/v18",
  hasHls: true,
  contentNote: "Chapter 4 includes written testimony about child sexual abuse. No abuse is shown.",
  aiDisclosure:
    "Written and directed by Henok Ghebrechristos · Visuals and sound built with AI generation and procedural tools under the author’s direction.",
  chapters: [
    { id: "prologue", number: "00", title: "Prologue", subtitle: "11:58 p.m.", start: 0, end: 68 },
    { id: "ch-06", number: "06", title: "The Leech", start: 788, end: 990 },
  ],
  sources: [
    {
      label: "Chapter One · The Leech",
      detail: "The American Millennial Manifesto",
      href: "/essays/amm-book-chapter-one-the-leech",
    },
  ],
  nextActions: [
    {
      label: "Read Chapter One of the Manifesto",
      to: "/essays/amm-book-chapter-one-the-leech",
      primary: true,
    },
  ],
};

test("Studio Films desk and public screening room meet WCAG 2.2 AA and wire placement slots", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });

  let placements = {
    dot_home: null as string | null,
    amm_home: "the-missing-witness" as string | null,
    book_one: null as string | null,
    academy_lead: "the-missing-witness" as string | null,
  };

  await page.route("**/v1/**", async (route) => {
    const path = new URL(route.request().url()).pathname.replace(/^\/__dot-api/, "");
    if (path === "/v1/auth/session") {
      return route.fulfill({
        json: { user: { id: "fixture-owner", role: "owner", is_owner: true } },
      });
    }
    if (path === "/v1/cinema/public") {
      return route.fulfill({
        json: { works: [PUBLISHED_WITNESS], placements },
      });
    }
    if (path === "/v1/cinema/studio") {
      return route.fulfill({
        json: {
          works: [
            {
              ...PUBLISHED_WITNESS,
              companionLabel: null,
              companionTo: null,
              youtubeUrl: "https://www.youtube.com/@dotheory",
              lifecycleState: "released",
              liveReleaseNumber: 1,
              updatedAt: "2026-12-29T00:00:00Z",
              releases: [
                {
                  id: "crl_1",
                  releaseNumber: 1,
                  durationSeconds: PUBLISHED_WITNESS.durationSeconds,
                  width: PUBLISHED_WITNESS.width,
                  height: PUBLISHED_WITNESS.height,
                  posterUrl: PUBLISHED_WITNESS.posterUrl,
                  captionsUrl: PUBLISHED_WITNESS.captionsUrl,
                  chaptersVttUrl: PUBLISHED_WITNESS.chaptersVttUrl,
                  streamBaseUrl: PUBLISHED_WITNESS.streamBaseUrl,
                  hasHls: true,
                  publishedAt: "2026-12-29T00:00:00Z",
                  withdrawnAt: null,
                },
              ],
            },
          ],
          placements,
        },
      });
    }
    if (path === "/v1/cinema/placements" && route.request().method() === "PUT") {
      const body = route.request().postDataJSON() as {
        placements: typeof placements;
      };
      placements = { ...placements, ...body.placements };
      return route.fulfill({ json: { placements } });
    }
    if (path === "/v1/site-content") return route.fulfill({ json: { blocks: {} } });
    if (path.startsWith("/v1/academy/delivery/catalog")) return route.fulfill({ json: [] });
    return route.fulfill({ status: 404, json: { detail: "No fixture" } });
  });

  // 1. Studio Films desk (`/studio/films`)
  await page.goto("/studio/films");
  await expect(
    page.getByRole("heading", { level: 1, name: "Films & placements" }),
  ).toBeVisible();
  await expect(page.getByLabel("AMM Home Hero")).toHaveValue("the-missing-witness");
  await expectNoHorizontalOverflow(page);
  await expectNoAxeViolations(page, "main");

  // 2. Public screening room (`/films/the-missing-witness`) — quiet poster before Play
  await page.goto("/films/the-missing-witness");
  await expect(
    page.getByRole("heading", { level: 1, name: "The Missing Witness" }),
  ).toBeVisible();
  await expect(page.locator("video")).toHaveCount(0);
  await expect(page.locator(".cinema-deck")).toHaveCount(0);
  await expectNoHorizontalOverflow(page);
  await expectNoAxeViolations(page, "main");

  // 3. Placement slot trigger on `/amm` opens quiet native <dialog> theater
  await page.goto("/amm");
  const trigger = page.getByRole("button", { name: "Trailer", exact: true });
  await expect(trigger).toBeVisible();
  await trigger.click();
  await expect(page.locator("dialog.cinema-theater")).toBeVisible();
});
