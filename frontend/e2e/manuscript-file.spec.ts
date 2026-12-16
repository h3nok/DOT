import { expect, test } from "@playwright/test";
import { expectNoHorizontalOverflow } from "./helpers";

for (const studio of ["AMM", "Book One"] as const) {
  test(`${studio} inserts a local Markdown passage at the selection as one undoable edit`, async ({ page }) => {
    const original = "Keep OLD ending.";
    const project = { id: "fixture-book", owner_id: "author", slug: "digital-organism-theory", type: "book", title: "Fixture book", status: "draft" };
    const section = { id: "fixture-section", project_id: project.id, title: "Fixture chapter", section_order: 0, parent_id: null, body_ref: "fixture.md", meta: { kind: "chapter", slug: "fixture" }, status: "draft" };
    const writes: string[] = [];
    await page.route("**/v1/**", route => {
      const path = new URL(route.request().url()).pathname.replace(/^\/__dot-api/, "");
      if (path === "/v1/publications/projects/fixture-book/validate") return route.fulfill({ json: { valid: true, errors: [] } });
      if (route.request().method() !== "GET") writes.push(path);
      if (path === "/v1/auth/session") return route.fulfill({ json: { user: { id: "author", role: "owner", is_owner: true } } });
      if (path === "/v1/academy/workspace") return route.fulfill({ json: { id: "space", slug: "dot-academy" } });
      if (path === "/v1/academy/spaces/space/works" || path.endsWith("/releases")) return route.fulfill({ json: [] });
      if (path === "/v1/publications/projects/fixture-book") return route.fulfill({ json: project });
      if (path === "/v1/publications/projects/fixture-book/sections") return route.fulfill({ json: [section] });
      if (path === "/v1/publications/sections/fixture-section/body") return route.fulfill({ contentType: "text/markdown", body: original });
      return route.fulfill({ status: 404, json: { detail: "Outside fixture" } });
    });
    await page.goto(studio === "AMM" ? "/studio/writing?series=amm" : "/studio/fixture-book?section=fixture");
    const editor = page.getByRole("textbox", { name: studio === "AMM" ? "Manuscript" : "Manuscript Markdown editor", exact: true });
    if (studio === "AMM") {
      await page.getByRole("button", { name: "Write a blank draft" }).click();
      await page.getByRole("textbox", { name: "Title", exact: true }).fill("Fixture chapter");
      await editor.fill(original);
    }
    await expect(editor).toHaveText(original);
    await editor.press("Home");
    for (let i = 0; i < 5; i++) await editor.press("ArrowRight");
    for (let i = 0; i < 3; i++) await editor.press("Shift+ArrowRight");
    expect(await page.evaluate(() => getSelection()?.toString())).toBe("OLD");

    const chooser = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: "Insert file", exact: true }).click();
    await (await chooser).setFiles({ name: "passage.md", mimeType: "text/markdown", buffer: Buffer.from("---\ntitle: Different title\ntags: [notes]\n---\n**new**") });
    await expect(editor).toHaveText("Keep **new** ending.");
    await expect(editor).toBeFocused();
    await expect(page.getByText("Inserted the body of passage.md. File metadata was skipped.")).toBeVisible();
    await editor.press("ControlOrMeta+z");
    await expect(editor).toHaveText(original);
    await editor.press("ControlOrMeta+y");
    await expect(editor).toHaveText("Keep **new** ending.");
    await page.getByLabel("File to insert").setInputFiles({ name: "broken.md", mimeType: "text/markdown", buffer: Buffer.from([0, 1]) });
    await expect(page.getByRole("alert").filter({ hasText: "plain-text or Markdown" })).toBeVisible();
    await expect(editor).toHaveText("Keep **new** ending.");
    await expect(page.getByRole("textbox", { name: studio === "AMM" ? "Title" : "Section title", exact: true })).toHaveValue("Fixture chapter");
    expect(writes).toEqual([]);
    await expectNoHorizontalOverflow(page);
  });
}
