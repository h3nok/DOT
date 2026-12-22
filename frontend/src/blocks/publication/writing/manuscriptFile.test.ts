import { describe, expect, it } from "vitest";
import { exportManuscript, importManuscript } from "./manuscriptFile";
import { readManuscriptFile, readManuscriptFragment } from "./manuscriptText";
import { manuscriptImages } from "../../../attention-os/reader/manuscriptTree";
import { exportArtworkMarkdown, writingReadiness } from "./manuscriptMedia";

describe("portable author-supplied manuscripts", () => {
  it("round-trips quoted metadata, claim notes and untouched Markdown", () => {
    const source = '---\ntitle: "A question: why?"\nsummary: >-\n  A multiline\n  summary.\nformat: case-study\nseries: Fixture series\ncover: fixture/banner.png\ncover_alt: A landscape\nlevels: [model]\nclaims:\n  - statement: A provisional claim\n    level: ""\n    origin: sourced\n    source: https://example.org/report\n    locator: Table 3\n---\n\n## Body\n\n  Indentation stays.\n\n![An image](fixture/figure.png "Caption")\n';
    const imported = importManuscript(source, "fixture.md");
    expect(imported.draft.title).toBe("A question: why?");
    expect(imported.draft.summary).toBe("A multiline summary.");
    const restored = importManuscript(exportManuscript(imported.draft, imported.claims, imported.slug), "fixture.md");
    expect(restored).toEqual(imported);
    expect(restored.claims[0].locator).toBe("Table 3");
    expect(restored.draft.body).toContain("  Indentation stays.");
  });
  it("accepts ordinary Markdown and never imports permission to publish", () => {
    expect(importManuscript("# Supplied title\n\nBody.\n", "draft.md").draft).toMatchObject({ title: "Supplied title", body: "Body.\n" });
    const imported = importManuscript("---\ntitle: Supplied\ndraft: false\n---\nText", "draft.md");
    expect(exportManuscript(imported.draft, imported.claims)).toContain("draft: true");
  });
  it.each([
    "---\ntitle: One\ntitle: Two\n---\nBody",
    "---\ntitle: &title Hello\nsummary: *title\n---\nBody",
    "---\nunrecognized: never discard this silently\n---\nBody",
    "---\npublished: 2026-02-30\n---\nBody",
    "---\npublished: 2026-03-01\nupdated: 2026-02-01\n---\nBody",
    "---\ntitle: Unclosed",
  ])("rejects invalid metadata without a partial import", source => {
    expect(() => importManuscript(source, "draft.md")).toThrow();
  });
  it("opens existing JSON backups", () => {
    expect(importManuscript(JSON.stringify({ schema: "dot.writing-draft.v1", title: "Backup", summary: "", body: "Saved text", claims: [] }), "draft.json").draft.body).toBe("Saved text");
  });
  it("replaces the body and only the settings supplied in a revised file", () => {
    const existing = importManuscript('---\ntitle: Chapter\nsummary: Original summary\nformat: letter\nseries: AMM\ncover: original.png\ncover_alt: Original figure\nlevels: [model]\nconcepts: [agency]\nclaims: [{ statement: A claim, level: Model }]\n---\nOriginal.', "chapter.md");
    existing.draft.revisionId = "revision-1";
    existing.draft.assets = [{ path: "original.png", width: 10, height: 10, bytes: 60, src: "blob:fixture" }];
    expect(importManuscript("New body.", "version-two.md", existing)).toMatchObject({
      draft: { ...existing.draft, body: "New body." }, claims: existing.claims,
    });
    const updated = importManuscript('---\ntitle: New title\ncover: new.png\nlevels: []\nclaims: []\n---\nNew body.', "chapter.md", existing);
    expect(updated.draft).toMatchObject({ title: "New title", presentation: {
      cover: { path: "new.png", alt: "", caption: "" }, series: "AMM", levels: [], concepts: ["agency"],
    } });
    expect(updated.claims).toEqual([]);
    expect(importManuscript("---\n\nA section break.\n", "break.md").draft.body).toBe("---\n\nA section break.\n");
  });
  it("preserves passage headings and plain text, and skips front matter from other editors", async () => {
    const body = "# A heading\r\n\r\n  A paragraph.\r\n";
    const metadata = "---\r\ntags: [research]\r\n---\r\n";
    const normalized = body.replaceAll("\r\n", "\n");
    await expect(readManuscriptFragment(new File([metadata + body], "notes.markdown"))).resolves.toEqual({ text: normalized, hasMetadata: true });
    await expect(readManuscriptFragment(new File([metadata + body], "notes.txt"))).resolves.toMatchObject({ text: (metadata + body).replaceAll("\r\n", "\n"), hasMetadata: false });
    await expect(readManuscriptFragment(new File(["---\n\nThe next passage.\n"], "notes.md"))).resolves.toMatchObject({ text: "---\n\nThe next passage.\n", hasMetadata: false });
  });
  it("reads BOM-marked text and rejects incomplete, empty, binary and oversized passages", async () => {
    await expect(readManuscriptFile(new File([new Uint8Array([255, 254, 169, 3])], "omega.TXT"))).resolves.toBe("Ω");
    await expect(readManuscriptFragment(new File(["---\ntitle: Missing body\n---\n"], "metadata.md"))).rejects.toThrow("no manuscript text");
    await expect(readManuscriptFragment(new File([new Uint8Array([0, 1])], "binary.md"))).rejects.toThrow("plain-text");
    await expect(readManuscriptFragment(new File(["   "], "empty.txt"))).rejects.toThrow("empty");
    await expect(readManuscriptFile(new File([new Uint8Array(2_000_001)], "large.md"))).rejects.toThrow("2 MB");
    await expect(readManuscriptFile(new File(["text"], "notes.pdf"))).rejects.toThrow(".md, .markdown, or .txt");
  });
  it("recognizes reference-style images but ignores examples in code", () => {
    expect(manuscriptImages('![A figure][id]\n\n[id]: ./post/figure.png\n\n```md\n![Example](missing.png)\n```')).toEqual([{ path: "post/figure.png", alt: "A figure" }]);
  });
  it("keeps missing artwork and unfinished claims out of publication", () => {
    const { draft } = importManuscript('---\ntitle: Supplied\ncover: post/banner.png\n---\n![](https://external.test/tracker.png)', "draft.md");
    expect(writingReadiness(draft, [])).toEqual(expect.arrayContaining([
      "Declare the material claims in this piece.", "Attach the banner: post/banner.png.", "Describe the banner image.",
      "Attach https://external.test/tracker.png, or remove its image markup.",
    ]));
  });
});

it("exports both inline and reference artwork without rewriting the manuscript", () => {
  const body = 'Unchanged prose.\n\n![Inline](post/a.png "Credit")\n\n![Referenced][figure]\n\n[figure]: ./post/a.png\n';
  const output = exportArtworkMarkdown(body, [{ path: "post/a.png", src: "https://api.example.test/public/image", width: 1200, height: 800, bytes: 200 }], "https://dotheory.org");
  expect(output).toContain('![Inline](https://api.example.test/public/image "Credit")');
  expect(output).toContain("[figure]: https://api.example.test/public/image");
  expect(output).toContain("![Referenced][figure]");
  expect(output.startsWith("Unchanged prose.\n\n")).toBe(true);
});
