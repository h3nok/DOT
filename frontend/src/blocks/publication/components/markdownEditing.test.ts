import { describe, expect, it } from "vitest";

import {
  insertMarkdownBlock,
  isStandaloneHttpUrl,
  pasteUrlOverSelection,
  prefixMarkdownLines,
  shouldConvertDoubleHyphenToEmDash,
  shouldExpandEmDashPlusHyphen,
  wrapMarkdownSelection,
} from "./markdownEditing";

describe("markdown editing", () => {
  it("wraps the current selection and keeps it selected", () => {
    const edit = wrapMarkdownSelection("A clear claim", 2, 7, "**", "**", "text");
    expect(edit.value).toBe("A **clear** claim");
    expect(edit.value.slice(edit.selectionStart, edit.selectionEnd)).toBe("clear");
  });

  it("gives inserted blocks calm paragraph spacing", () => {
    const edit = insertMarkdownBlock("Before.\n\nAfter.", 9, 9, "> A passage.");
    expect(edit.value).toBe("Before.\n\n> A passage.\n\nAfter.");
  });

  it("prefixes every selected line", () => {
    const edit = prefixMarkdownLines("One\nTwo", 0, 7, "> ", "Quote");
    expect(edit.value).toBe("> One\n> Two");
  });

  it("turns a URL pasted over selected prose into a Markdown link", () => {
    expect(isStandaloneHttpUrl("https://dotheory.org/amm")).toBe(true);
    expect(isStandaloneHttpUrl("not a url")).toBe(false);

    const edit = pasteUrlOverSelection("Read the letter here.", 5, 15, "https://dotheory.org/amm");
    expect(edit).not.toBeNull();
    expect(edit!.value).toBe("Read [the letter](https://dotheory.org/amm) here.");
    expect(edit!.selectionStart).toBe(edit!.value.indexOf(" here."));
  });

  it("does not re-wrap selections that are already links or URLs", () => {
    expect(pasteUrlOverSelection("https://example.org", 0, 19, "https://dotheory.org")).toBeNull();
    expect(pasteUrlOverSelection("Read [word](x)", 6, 10, "https://dotheory.org")).toBeNull();
    expect(pasteUrlOverSelection("Read word", 4, 4, "https://dotheory.org")).toBeNull();
  });

  it("converts double hyphens into em-dashes in prose while preserving rules, front matter, and code", () => {
    expect(shouldConvertDoubleHyphenToEmDash("Take a phone-")).toBe(true);
    expect(shouldConvertDoubleHyphenToEmDash("What is devastating-")).toBe(true);
    expect(shouldConvertDoubleHyphenToEmDash("-")).toBe(false);
    expect(shouldConvertDoubleHyphenToEmDash("\n--")).toBe(false);
    expect(shouldConvertDoubleHyphenToEmDash("  -")).toBe(false);
    expect(shouldConvertDoubleHyphenToEmDash("---\ntitle: test-")).toBe(false);
    expect(shouldConvertDoubleHyphenToEmDash("```\nlet x = a-")).toBe(false);
    expect(shouldConvertDoubleHyphenToEmDash("inline `flag-")).toBe(false);
    expect(shouldExpandEmDashPlusHyphen("\n—")).toBe(true);
  });
});
