import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./helpers";
import AMM from '../src/content/amm.json' with { type: 'json' };

test("the owner can edit AMM copy privately, reopen it, and publish deliberately", async ({ page }) => {
  let owner = true;
  const rows: Record<string, { key: string; draft_value: string; published_value: string | null; updated_at: string; published_at: string | null }> = {};
  const writes: Array<{ value: string; publish: boolean; expected_updated_at: string | null }> = [];
  await page.route("**/v1/**", async route => {
    const path = new URL(route.request().url()).pathname.replace(/^\/__dot-api/, "");
    if (path === "/v1/auth/session") return route.fulfill({ json: { user: owner ? { id: "fixture-owner", role: "owner", is_owner: true } : null } });
    if (path === "/v1/site-content/drafts") return route.fulfill({ json: { blocks: Object.values(rows) } });
    if (path === "/v1/site-content") return route.fulfill({ json: { blocks: Object.fromEntries(Object.values(rows).filter(row => row.published_value).map(row => [row.key, row.published_value])) } });
    if (path.startsWith("/v1/site-content/") && route.request().method() === "PUT") {
      const key = decodeURIComponent(path.split("/").at(-1)!);
      const body = route.request().postDataJSON(); writes.push(body);
      rows[key] = { key, draft_value: body.value, published_value: body.publish ? body.value : rows[key]?.published_value ?? null, updated_at: `2026-10-15T10:00:0${writes.length}Z`, published_at: null };
      return route.fulfill({ json: rows[key] });
    }
    if (path.startsWith("/v1/academy/delivery/catalog")) return route.fulfill({ json: [] });
    if (path === "/v1/readers/status") return route.fulfill({ json: { available: false } });
    return route.fulfill({ status: 404, json: { detail: "No fixture" } });
  });
  await page.goto("/amm/");
  await page.getByRole("link", { name: "Edit this page", exact: true }).click();
  const field = page.getByRole("region", { name: "Primary reading link", exact: true });
  await expect(field.getByRole('textbox')).toHaveValue(AMM.model.thesisAction);
  await expect(page.getByRole("textbox", { name: "Chapter One link", exact: true })).toHaveValue(AMM.heroAction);
  // The groups follow the page as a reader meets it (2026-11-22), with what every page shares last.
  const groups = await page.locator('.page-copy-sections > details > summary').allTextContents();
  expect(groups.slice(0, 5)).toEqual(['Opening', 'Home · The thesis', 'Home · The model', 'Home · What AMM proposes', 'Home · The book']);
  expect(groups.slice(-2)).toEqual(['Shared labels', 'Footer']);
  await field.getByRole("textbox").fill("Synthetic private reading link");
  await field.getByRole("button", { name: "Save draft", exact: true }).click();
  await expect(field.getByText("Draft saved privately.")).toBeVisible();
  expect(writes[0]).toMatchObject({ publish: false, expected_updated_at: null });
  expect(rows["amm.model.thesisaction"]).toMatchObject({ draft_value: "Synthetic private reading link", published_value: null });
  await page.reload();
  await expect(field.getByRole("textbox")).toHaveValue("Synthetic private reading link");
  await expectNoHorizontalOverflow(page);
  await page.getByRole("link", { name: "View the page", exact: true }).click();
  await expect(page.locator('.amm-hero-actions .amm-hero-thesis-link')).toHaveAccessibleName(AMM.model.thesisAction);
  await page.getByRole("link", { name: "Edit this page", exact: true }).click();
  await field.getByRole("button", { name: "Publish change", exact: true }).click();
  await expect(field.getByText("Published on the page.")).toBeVisible();
  expect(writes[1]).toMatchObject({ publish: true, expected_updated_at: "2026-10-15T10:00:01Z" });
  const finance = page.locator('.page-copy-sections > details').filter({ has: page.getByText('Figures page', { exact: true }) });
  await expect(finance.getByRole('textbox')).toHaveCount(0);
  await finance.locator(':scope > summary').click();
  const explanation = finance.getByRole('textbox', { name: 'Heading: wealth', exact: true });
  await explanation.fill('Synthetic owner revision of the finance line.');
  await finance.locator(':scope > summary').click();
  await finance.locator(':scope > summary').click();
  await expect(explanation).toHaveValue('Synthetic owner revision of the finance line.');
  const financeField = finance.getByRole('region', { name: 'Heading: wealth', exact: true });
  await financeField.getByRole('button', { name: 'Publish change', exact: true }).click();
  await expect(financeField.getByText('Published on the page.')).toBeVisible();
  const screens = page.locator('.page-copy-sections > details').filter({ has: page.getByText('Home · The model', { exact: true }) });
  await screens.locator(':scope > summary').click();
  const label = screens.getByRole('region', { name: 'Diagnosis link', exact: true });
  await label.getByRole('textbox').fill('Synthetic diagnosis link, edited by the owner');
  await label.getByRole('button', { name: 'Publish change', exact: true }).click();
  await expect(label.getByText('Published on the page.')).toBeVisible();
  await page.getByRole('link', { name: 'View the figures', exact: true }).click();
  await expect(page.getByText('Synthetic owner revision of the finance line.')).toBeVisible();
  owner = false;
  await page.goto("/amm");
  await expect(page.locator('.amm-hero-actions .amm-hero-thesis-link')).toHaveAccessibleName("Synthetic private reading link");
  await expect(page.locator('.amm-hero-threshold .amm-button')).toHaveAccessibleName(AMM.heroAction);
  await expect(page.getByRole("link", { name: "Edit this page" })).toHaveCount(0);
  await expect(page.locator('#amm-inversion').getByRole('link', { name: 'Synthetic diagnosis link, edited by the owner' })).toHaveAttribute('href', '/essays/amm-book-chapter-three-the-host-and-the-infection#3-the-inversion-in-practice');
  await page.goto("/studio/pages/amm");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  await expect(page.getByRole("textbox")).toHaveCount(0);
});

test("the owner can put a field's original wording back, after confirming", async ({ page }) => {
  const rows: Record<string, { key: string; draft_value: string; published_value: string | null; updated_at: string; published_at: string | null }> = {
    "amm.opening.chapteroneaction": { key: "amm.opening.chapteroneaction", draft_value: "An owner's published reading link", published_value: "An owner's published reading link", updated_at: "2026-11-22T10:00:00Z", published_at: "2026-11-22T10:00:00Z" },
  };
  const deleted: string[] = [];
  await page.route("**/v1/**", async route => {
    const path = new URL(route.request().url()).pathname.replace(/^\/__dot-api/, "");
    if (path === "/v1/auth/session") return route.fulfill({ json: { user: { id: "fixture-owner", role: "owner", is_owner: true } } });
    if (path === "/v1/site-content/drafts") return route.fulfill({ json: { blocks: Object.values(rows) } });
    if (path === "/v1/site-content") return route.fulfill({ json: { blocks: Object.fromEntries(Object.values(rows).filter(row => row.published_value).map(row => [row.key, row.published_value])) } });
    if (path.startsWith("/v1/site-content/") && route.request().method() === "DELETE") {
      const key = decodeURIComponent(path.split("/").at(-1)!);
      deleted.push(key); delete rows[key];
      return route.fulfill({ status: 204, body: "" });
    }
    if (path.startsWith("/v1/academy/delivery/catalog")) return route.fulfill({ json: [] });
    if (path === "/v1/readers/status") return route.fulfill({ json: { available: false } });
    return route.fulfill({ status: 404, json: { detail: "No fixture" } });
  });
  await page.goto("/studio/pages/amm");
  const field = page.getByRole("region", { name: "Chapter One link", exact: true });
  await expect(field.getByRole("textbox")).toHaveValue("An owner's published reading link");
  // Untouched fields offer nothing to restore.
  const untouched = page.getByRole("region", { name: "Primary reading link", exact: true });
  await expect(untouched.getByRole("textbox")).toHaveValue(AMM.model.thesisAction);
  await expect(untouched.getByRole("button", { name: "Restore original wording" })).toHaveCount(0);
  await field.getByRole("button", { name: "Restore original wording", exact: true }).click();
  const confirm = field.getByRole("group", { name: "Restore original wording" });
  await expect(confirm).toContainText(AMM.heroAction);
  await confirm.getByRole("button", { name: "Keep mine", exact: true }).click();
  expect(deleted).toEqual([]);
  await field.getByRole("button", { name: "Restore original wording", exact: true }).click();
  await field.getByRole("group", { name: "Restore original wording" }).getByRole("button", { name: "Restore it", exact: true }).click();
  await expect(field.getByText("Original wording restored on the page.")).toBeVisible();
  expect(deleted).toEqual(["amm.opening.chapteroneaction"]);
  await expect(field.getByRole("textbox")).toHaveValue(AMM.heroAction);
  await expect(field.getByRole("button", { name: "Restore original wording" })).toHaveCount(0);
  await page.getByRole("link", { name: "View the page", exact: true }).click();
  await expect(page.locator(".amm-hero-threshold .amm-button")).toHaveAccessibleName(AMM.heroAction);
  await expect(page.locator(".amm-hero-actions .amm-hero-thesis-link")).toHaveAccessibleName(AMM.model.thesisAction);
});

for (const chapter of [
  { slug: "amm-chapter-one-the-leech", title: "Chapter One: The Leech" },
  { slug: "amm-book-chapter-four-authorship-without-dominance", title: "Chapter Four: Authorship Without Dominance" },
]) test(`the owner can line edit ${chapter.title} from its reading page`, async ({ page }) => {
  await page.route("**/v1/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/auth/session")) return route.fulfill({ json: { user: { id: "owner", role: "owner", is_owner: true } } });
    if (path.includes("/delivery/catalog")) return route.fulfill({ json: [] });
    if (path.endsWith("/academy/workspace")) return route.fulfill({ json: { id: "space", slug: "dot-academy", title: "Workspace" } });
    if (path.endsWith("/spaces/space/works")) return route.fulfill({ json: [] });
    return route.fulfill({ status: 404, json: { detail: "No fixture" } });
  });
  await page.goto(`/essays/${chapter.slug}`);
  await page.getByRole("link", { name: "Edit this chapter", exact: true }).click();
  await expect(page.getByLabel("Title", { exact: true })).toHaveValue(chapter.title);
  await expect(page.getByRole("link", { name: "The American Millennial Manifesto — Home", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "DOT — Home", exact: true })).toHaveCount(0);
  await expect(page.getByText(/Original text and artwork opened/)).toBeVisible();
  await expectNoHorizontalOverflow(page);
});

test("AMM features the latest standalone release instead of book chapters, and Studio can pin or reset it", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const rows: Record<string, { key: string; draft_value: string; published_value: string | null; updated_at: string; published_at: string | null }> = {};
  await page.route("**/v1/**", async route => {
    const path = new URL(route.request().url()).pathname.replace(/^\/__dot-api/, "");
    if (path === "/v1/auth/session") return route.fulfill({ json: { user: { id: "fixture-owner", role: "owner", is_owner: true } } });
    if (path === "/v1/site-content/drafts") return route.fulfill({ json: { blocks: Object.values(rows) } });
    if (path === "/v1/site-content") return route.fulfill({ json: { blocks: Object.fromEntries(Object.values(rows).filter(row => row.published_value).map(row => [row.key, row.published_value])) } });
    if (path.startsWith("/v1/site-content/") && route.request().method() === "PUT") {
      const key = decodeURIComponent(path.split("/").at(-1)!);
      const body = route.request().postDataJSON();
      rows[key] = { key, draft_value: body.value, published_value: body.publish ? body.value : null, updated_at: "2026-12-12T12:00:00Z", published_at: body.publish ? "2026-12-12T12:00:00Z" : null };
      return route.fulfill({ json: rows[key] });
    }
    if (path.startsWith("/v1/site-content/") && route.request().method() === "DELETE") {
      const key = decodeURIComponent(path.split("/").at(-1)!);
      delete rows[key];
      return route.fulfill({ status: 204, body: "" });
    }
    if (path.startsWith("/v1/academy/delivery/catalog")) {
      return route.fulfill({
        json: [
          {
            work_id: "death-by-american-myth",
            work_slug: "death-by-american-myth",
            title: "Death by American Myth",
            summary: "How propaganda turns institutional failure into personal blame.",
            kind: "essay",
            release_number: 1,
            released_at: "2026-12-09T12:00:00Z",
            withdrawn_at: null,
            presentation: { format: "essay", series: AMM.series },
          },
        ],
      });
    }
    if (path === "/v1/readers/status") return route.fulfill({ json: { available: false } });
    return route.fulfill({ status: 404, json: { detail: "No fixture" } });
  });

  await page.goto("/amm");
  await expect(page.getByRole("region", { name: "Death by American Myth" })).toBeVisible();
  await expect(page.getByRole("region", { name: "Chapter Four: Authorship Without Dominance" })).toHaveCount(0);

  await page.goto("/studio/pages/amm");
  const card = page.getByRole("region", { name: "Featured writing on AMM Home" });
  await expect(card).toContainText("Automatic · Latest piece");
  await expect(card).toContainText("Death by American Myth");

  await card.getByLabel("Featured item on AMM Home").selectOption("essay:amm-book-chapter-four-authorship-without-dominance");
  await expect(card).toContainText("Pinned in Studio");
  await page.getByRole("link", { name: "View the page", exact: true }).click();
  await expect(page.getByRole("region", { name: "Chapter Four: Authorship Without Dominance" })).toBeVisible();

  await page.goto("/studio/pages/amm");
  await page.getByRole("button", { name: "Use latest automatically", exact: true }).click();
  await expect(card).toContainText("Automatic · Latest piece");
  await page.getByRole("link", { name: "View the page", exact: true }).click();
  await expect(page.getByRole("region", { name: "Death by American Myth" })).toBeVisible();
});
