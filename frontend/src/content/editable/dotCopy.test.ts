import { describe, expect, it } from "vitest";

import CONTACT from "../contact.json";
import { documentFields, pageCopyFields, publishedResolver, resolveDocument, resolvePageCopy } from "./dotCopy.js";

describe("DOT page copy", () => {
  it("offers words, never identifiers, links, or tones", () => {
    const fields = pageCopyFields("contact", CONTACT);
    expect(fields.map(field => field.key)).toContain("dot.contact.purposes.project.title");
    expect(fields.some(field => /\.(value|tone)$/.test(field.path))).toBe(false);
    expect(pageCopyFields("home", { title: "Words", sourcePath: "/book", link: "https://example.com" }).map(field => field.key)).toEqual(["dot.home.title"]);
  });

  it("resolves published words by stable key and keeps released words otherwise", () => {
    const resolved = resolvePageCopy("contact", CONTACT, publishedResolver({ "dot.contact.purposes.writing.title": "Books and essays", "dot.contact.next": "  " }));
    expect(resolved.purposes.find(item => item.value === "writing")?.title).toBe("Books and essays");
    expect(resolved.next).toBe(CONTACT.next);
    expect(CONTACT.purposes.find(item => item.value === "writing")?.title).not.toBe("Books and essays");
  });

  it("edits a Markdown page one section at a time", () => {
    const page = "# Privacy\n\nIntro.\n\n## Reading\n\nNo trackers.\n\n## Changes\n\nDated.\n";
    expect(documentFields("privacy", page).map(field => field.key)).toEqual(["dot.page.privacy.opening", "dot.page.privacy.reading", "dot.page.privacy.changes"]);
    const resolved = resolveDocument("privacy", page, publishedResolver({ "dot.page.privacy.changes": "## Changes\n\nRevised." }));
    expect(resolved).toContain("No trackers.");
    expect(resolved).toContain("Revised.");
    expect(resolved).not.toContain("Dated.");
  });
});
