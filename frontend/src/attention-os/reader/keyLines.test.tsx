import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { BookMarkdown } from "./BookMarkdown";
import FIXTURE from "./keyLines.fixture.json";
import { CLAIM_LEVELS } from "./editorialGrammar";
import { keyLineRanges, keyLinesForExport, withoutKeyLineMarks } from "./keyLines";
import { divideParagraph, readPiece, sentenceBreaks } from "./passages";

const post = (content: string) => render(<BookMarkdown content={content} variant="post" />).container;

describe("key lines", () => {
  it("sets the marked words without changing the sentence", () => {
    const page = post("Compromise hardens. ==We are quietly *disarmed*, one step at a time.== Then silence.");
    expect(page.querySelector("mark.key-line")?.textContent).toBe("We are quietly disarmed, one step at a time.");
    expect(page.querySelector("mark.key-line em")?.textContent).toBe("disarmed");
    expect(page.querySelector("p")?.textContent).toBe("Compromise hardens. We are quietly disarmed, one step at a time. Then silence.");
    expect(page.querySelector(".held-line")).toBeNull();
  });

  it("holds a line that stands alone in its paragraph", () => {
    const page = post("Before.\n\n==The word is whatever stops the fear.==\n\nAfter.");
    expect(page.querySelector("p.held-line")?.textContent).toBe("The word is whatever stops the fear.");
  });

  it("marks several lines in one paragraph, and inside lists and callouts", () => {
    const page = post("==One== and ==two==.\n\n- a ==third== here\n\n> **Key idea**\n>\n> a ==fourth==");
    expect([...page.querySelectorAll("mark")].map((mark) => mark.textContent)).toEqual(["One", "two", "third", "fourth"]);
  });

  it.each([
    ["a comparison", "if a == b and c == d then"],
    ["an unpaired fence", "an ==open mark that never closes"],
    ["a run of equals signs", "a ===divider=== here"],
    ["code", "`==not a mark==`"],
    ["escaped equals signs", "a \\=\\=b\\=\\= c"],
  ])("leaves %s as typed", (_, source) => {
    const page = post(source);
    expect(page.querySelector("mark")).toBeNull();
    expect(page.textContent?.trim()).toBe(source.replace(/[`\\]/g, ""));
  });

  // The newsletter's parser is tested against the same cases (backend test_key_lines.py).
  it.each(FIXTURE)("agrees with the email on $name", ({ markdown, marked, plain, held }) => {
    const page = post(markdown);
    expect([...page.querySelectorAll("mark")].map((mark) => mark.textContent)).toEqual(marked);
    expect(page.querySelectorAll(".held-line")).toHaveLength(held);
    const ranges = keyLineRanges(markdown);
    expect(ranges).toHaveLength(marked.length);
    expect(ranges.filter((range) => range.held)).toHaveLength(held);
    expect(withoutKeyLineMarks(markdown)).toBe(plain);
  });

  it("never pairs across paragraphs", () => {
    expect(post("an ==open\n\nand a close== here").querySelector("mark")).toBeNull();
  });

  it("finds marks in the source, outside code", () => {
    const source = "a ==b== c\n\n```\n==code==\n```\n\n`==x==` and ==d *e*==";
    expect(keyLineRanges(source).map((range) => range.text)).toEqual(["b", "d *e*"]);
    expect(keyLineRanges(source).every((range) => source.slice(range.from, range.to) === `==${range.text}==`)).toBe(true);
  });

  it("becomes bold or a quotation where the mark is unknown, and plain where only the words matter", () => {
    expect(keyLinesForExport("a ==b **c** d== `==e==`")).toBe("a **b c d** `==e==`");
    expect(keyLinesForExport("Before.\n\n==Held line.==\n\nAfter.")).toBe("Before.\n\n> Held line.\n\nAfter.");
    expect(withoutKeyLineMarks("a ==b *c*== d")).toBe("a b *c* d");
    expect(keyLinesForExport("**We are ==quietly== disarmed.**")).toBe("**We are quietly disarmed.**");
    expect(keyLinesForExport("==1984. The year it began.==")).toBe("> 1984\\. The year it began.");
    expect(keyLinesForExport("no marks == here, \\==nor here==")).toBe("no marks == here, \\==nor here==");
  });

  it("sets a claim's level before a large line, not inside its mark", () => {
    for (const { label, id } of CLAIM_LEVELS) {
      const line = post(`==**${label}:** Awareness grows here.==`).querySelector("p.held-line")!;
      expect(line).toHaveAttribute("data-claim-level", id);
      expect(line.querySelector(":scope > strong")?.textContent).toBe(`${label}:`);
      expect(line.querySelector("mark")?.textContent).toBe("Awareness grows here.");
    }
    expect(readPiece("==**Hypothesis:** Awareness grows here.==").lines[0]).toMatchObject({ claimLevel: "hypothesis", held: true, source: "==Awareness grows here.==" });
  });

  it("keeps a run of stacked lines together when one carries a mark", () => {
    const page = post("Fear is named.\n\nImpulse is ==delayed==.\n\nRage is turned.");
    expect(page.querySelectorAll(".book-draft-line")).toHaveLength(3);
  });
});

describe("the piece taken apart", () => {
  const sentence = (n: number, words = 20) => `Sentence ${n} ${Array.from({ length: words - 2 }, () => "word").join(" ")}.`;

  it("keeps the marked sentences whole and in order, under their headings, with their passages", () => {
    const piece = readPiece("Before it. Opening ==first line==, with a qualifier. After.\n\n## Turn\n\nNo mark here.\n\n==Held.==\n\n## Quiet\n\nNothing marked.\n\n## References\n\n[1] ==Not a line==.");
    expect(piece.sections.map((section) => [section.title, section.lines.map((line) => line.source)])).toEqual([
      ["", ["Opening ==first line==, with a qualifier."]], ["Turn", ["==Held.=="]], ["Quiet", []],
    ]);
    expect(piece.lines[0].passage).toContain("Before it.");
    expect(piece.lines.map((line) => line.held)).toEqual([false, true]);
    expect(piece.apparatus).toBe("references");
  });

  it("makes one line of two marks in one sentence, and reads marks inside a quotation", () => {
    const piece = readPiece("The ==first== and the ==second== meet. Another ==third==.\n\n> He said ==this\n> plainly==. Then left.");
    expect(piece.lines.map((line) => [line.source, line.marks])).toEqual([
      ["The ==first== and the ==second== meet.", 2], ["Another ==third==.", 1], ["He said ==this plainly==.", 1],
    ]);
  });

  it("gives each heading its passages, skips the picture that opens the piece, and stops before the references", () => {
    const piece = readPiece("![Cover](c.webp)\n\nOne.\n\n## Turn\n\nTwo.\n\nThree.\n\n![Alt](a.webp)\n\n> **Ask yourself**\n>\n> Four?\n\n## References\n\n[1] Source.");
    expect(piece.sections.map((section) => [section.title, section.passages.map((passage) => passage.kind)])).toEqual([
      ["", ["text"]], ["Turn", ["text", "text", "block", "callout"]],
    ]);
  });

  it("carries a claim's level with its line and with every part of its paragraph", () => {
    const piece = readPiece(`**Hypothesis:** ==Awareness grows.== ${sentence(1, 60)} ${sentence(2, 60)}`);
    expect(piece.lines[0]).toMatchObject({ claimLevel: "hypothesis", source: "==Awareness grows.==" });
    expect(piece.passages.map((passage) => passage.claimLevel)).toEqual([undefined, "hypothesis"]);
  });

  it("carries link targets into each slice and leaves footnotes to the full text", () => {
    const piece = readPiece("See [the act][a] and more.[^n]\n\n[a]: https://example.org\n\n[^n]: A note.");
    expect(piece.passages.map((passage) => passage.source)).toEqual(["See [the act][a] and more.\n\n[a]: https://example.org"]);
  });

  it("shows a paragraph whole up to ninety words", () => {
    expect(divideParagraph(Array.from({ length: 4 }, (_, index) => sentence(index + 1, 22)).join(" "))).toHaveLength(1);
  });

  it("divides a longer one only at sentence ends, evenly, losing nothing", () => {
    const paragraph = Array.from({ length: 9 }, (_, index) => sentence(index + 1)).join(" ");
    const parts = divideParagraph(paragraph);
    expect(parts.map((part) => part.source).join(" ")).toBe(paragraph);
    expect(parts.map((part) => part.source.split(" ").length)).toEqual([60, 60, 60]);
    expect(parts.map((part) => part.before)).toEqual([undefined, sentence(3), sentence(6)]);
    const long = divideParagraph(`${sentence(1, 70)} ${sentence(2, 40)}`)[1].before!;
    expect(long).toMatch(/^… (?:word ){17}word\.$/);
  });

  it("never cuts a link, emphasis or key line in two", () => {
    const linked = `[Sentence one. ${"word ".repeat(40)}Two. Three](https://example.org)`;
    const parts = divideParagraph(`${sentence(1, 40)} ${linked} ${sentence(2, 40)} ==${sentence(3, 30)}== ${sentence(4, 30)}`).map((part) => part.source);
    expect(parts.some((part) => part.includes(linked))).toBe(true);
    expect(parts.every((part) => (part.match(/==/g)?.length ?? 0) % 2 === 0)).toBe(true);
  });

  it("reads a sentence that wraps in the source as one sentence", () => {
    expect(readPiece("You may keep the ==whole reward==\nonly if nobody else\npaid for it. Then more.").lines[0].source).toBe("You may keep the ==whole reward== only if nobody else paid for it.");
    const wrapped = Array.from({ length: 6 }, (_, index) => sentence(index + 1).replace(/((?:\S+ ){6})/g, "$1\n")).join(" ");
    expect(divideParagraph(wrapped).every((part) => part.source.endsWith("."))).toBe(true);
  });

  it.each(["Sources and Notes", "Source Notes", "Notes & Sources", "References:", "Endnotes", "Works Cited"])("ends the reading at “%s”", (title) => {
    expect(readPiece(`One.\n\n## ${title}\n\n[1] A source.`).passages).toHaveLength(1);
  });

  it("keeps the title of a heading that holds only other headings", () => {
    const piece = readPiece("# The piece\n\n## The Four Mouths\n\n### The Tolls\n\nText.\n\n### The Courts\n\nText.\n\n## After\n\nText.");
    expect(piece.sections.map((section) => [section.title, section.above])).toEqual([["The Tolls", ["The Four Mouths"]], ["The Courts", ["The Four Mouths"]], ["After", []]]);
  });

  it("knows a piece that carries its own notes", () => {
    expect(readPiece("One.[^a]\n\n[^a]: Note.").notes).toBe(true);
    expect(readPiece("One.").notes).toBe(false);
  });

  it("divides the same way whichever sentence is marked", () => {
    const sentences = [18, 9, 31, 12, 25, 40, 7, 22, 16].map((words, index) => sentence(index + 1, words));
    const plain = divideParagraph(sentences.join(" ")).map((part) => part.source);
    sentences.forEach((_, marked) => {
      const parts = divideParagraph(sentences.map((words, index) => (index === marked ? `==${words}==` : words)).join(" "));
      expect(parts.map((part) => part.source.replaceAll("==", ""))).toEqual(plain);
    });
  });

  it("keeps abbreviations and numbered citations with their sentence", () => {
    const text = "By 2024, U.S. Treasury staff left. Dr. Smith agreed. They moved abroad.[1] On Wall Street it rose.";
    expect(sentenceBreaks(text).map((at) => text.slice(at).slice(0, 4))).toEqual(["Dr. ", "They"]);
    const long = `${sentence(1, 58)} Spending moved abroad.[1] On Wall Street ${"it rose ".repeat(30)}there.`;
    expect(divideParagraph(long).map((part) => part.source).find((part) => part.includes("[1]"))).toMatch(/\[1\]$/);
  });
});
