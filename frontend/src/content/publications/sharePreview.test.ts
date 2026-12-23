import { describe, expect, it } from "vitest";
import { openingWords } from "./sharePreview";

describe("the words a shared link shows when a piece has no summary", () => {
  it("are the author's own first words, without Markdown, headings or notes", () => {
    expect(openingWords("# Title\n\n![A calf](calf.webp)\n\nTo my ==family== and **friends**,[^1]\n\n> A quotation.\n\nWe look away.\n\n[^1]: A note.")).toBe("To my family and friends, We look away.");
  });
  it("end at a sentence within reach, or show that they go on", () => {
    const first = "The first sentence is long enough to stand on its own in a preview, and it says one whole thing.";
    expect(openingWords(`${first} ${"The second goes on and on ".repeat(8)}.`)).toBe(first);
    const running = openingWords("word ".repeat(80));
    expect(running).toMatch(/word…$/);
    expect(running.length).toBeLessThanOrEqual(200);
  });
  it("are nothing for a piece without paragraphs", () => {
    expect(openingWords("# Only a title")).toBe("");
  });
});
