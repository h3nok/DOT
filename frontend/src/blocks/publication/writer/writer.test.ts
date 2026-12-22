import { describe, expect, it } from "vitest";

import { fitDictation, spokenToText } from "./dictationText";
import { diffManuscript, diffWords } from "./manuscriptDiff";
import { readProse, wordStats } from "./proseLens";
import { paragraphAt, speakableText } from "./useReadAloud";

describe("dictation text", () => {
  it("turns spoken structure commands into breaks for both engines", () => {
    expect(spokenToText("The Canvas carries state. New paragraph. The Painting shapes it", "local")).toBe("The Canvas carries state.\n\nThe Painting shapes it");
    expect(spokenToText("first line new line second", "local")).toBe("first line\nsecond");
  });

  it("applies punctuation commands only to the browser engine, which does not punctuate", () => {
    expect(spokenToText("is it fear question mark yes comma it is", "browser")).toBe("is it fear? Yes, it is");
    expect(spokenToText("a question mark is punctuation", "local")).toBe("a question mark is punctuation");
  });

  it("fits dictation to the words around the cursor", () => {
    expect(fitDictation("The Leech", "is a behavior.", "")).toBe(" is a behavior.");
    expect(fitDictation("It ends here. ", "then it begins", "")).toBe("Then it begins");
    expect(fitDictation("", "begin", "Big C")).toBe("Begin ");
    expect(fitDictation("word", ", and more", "")).toBe(", and more");
    expect(fitDictation("word", "   ", "")).toBe("");
  });
});

describe("prose lens", () => {
  it("points at long sentences, filler, hedges, passive voice, and near repetition", () => {
    const long = `${Array.from({ length: 45 }, (_, index) => `word${index}`).join(" ")}.`;
    const text = `${long}\n\nIt was really decided. Perhaps the Canvas carries the Canvas.`;
    const kinds = readProse(text).map(finding => finding.kind);
    expect(kinds).toEqual(expect.arrayContaining(["long-sentence", "filler", "hedge", "passive", "repetition"]));
  });

  it("ignores front matter, code, math, and link targets", () => {
    const text = "---\ntitle: really very\n---\n\n`really` $$x$$ [link](https://example.com/really-very)\n";
    expect(readProse(text)).toEqual([]);
  });

  it("reports offsets that select the finding in the source", () => {
    const text = "We just begin.";
    const [finding] = readProse(text);
    expect(text.slice(finding.start, finding.end)).toBe("just");
  });
});

describe("word stats", () => {
  it("folds depth passages out of the core count, as the reader does", () => {
    const text = "One two three.\n\n::: depth Formal note\nfour five six seven\n:::\n\nEight.";
    expect(wordStats(text)).toMatchObject({ words: 8, coreWords: 4, depthPassages: 1, readingMinutes: 1 });
  });
});

describe("manuscript diff", () => {
  it("shows word changes inside a rewritten paragraph and whole added paragraphs", () => {
    const changes = diffManuscript("The Leech dominates.\n\nKept.", "The Leech wants to dominate.\n\nKept.\n\nA new close.");
    expect(changes).toHaveLength(2);
    expect(changes[0]).toMatchObject({ kind: "changed" });
    expect(changes[1]).toEqual({ kind: "added", text: "A new close." });
  });

  it("reconstructs both texts from word parts", () => {
    const parts = diffWords("a b c d", "a x c d e");
    expect(parts.filter(part => part.kind !== "added").map(part => part.text).join("")).toBe("a b c d");
    expect(parts.filter(part => part.kind !== "removed").map(part => part.text).join("")).toBe("a x c d e");
  });

  it("is empty when nothing changed", () => {
    expect(diffManuscript("Same.\n\nText.", "Same.\n\n\nText.")).toEqual([]);
  });
});

describe("read aloud", () => {
  it("speaks words, not Markdown", () => {
    expect(speakableText("## Heading\n\n**Bold** [link](https://x.y) ![alt](a.png)\n\n$$x=1$$")).toBe("Heading Bold link (equation)");
    expect(speakableText("A ==marked line== and more.")).toBe("A marked line and more.");
  });

  it("drops one side of a mark when the selection holds only part of it, and leaves a comparison", () => {
    expect(speakableText("ine== and more words.")).toBe("ine and more words.");
    expect(speakableText("A ==marked")).toBe("A marked");
    expect(speakableText("if a == b")).toBe("if a == b");
  });

  it("finds the paragraph around the cursor", () => {
    const text = "First.\n\nSecond paragraph.\n\nThird.";
    const range = paragraphAt(text, 12);
    expect(text.slice(range.start, range.end)).toBe("Second paragraph.");
  });
});
