import { afterEach, describe, expect, it } from "vitest";
import { findPassage, isPassageHash, passageFrom, passageHash } from "./passage";

const TEXT = `
  <h2>The Lit Room</h2>
  <p>How could a stranger describe my life—and leave me out of it—and <em>still</em> be right?</p>
  <p>We are trained to confuse the one small, partially lit room for the whole house.</p>
  <p>The Leech is a behavior. The Leech is organized, protected, and repeated.<button>Copy</button></p>
  <p>Café ሰላም ኩሉ 300,000 years don’t end here.</p>`;

function page(html = TEXT) {
  const root = document.createElement("div");
  root.innerHTML = html;
  document.body.append(root);
  return root;
}
/** Select from the nth place `from` appears to the first `to` after it, as a reader's pointer would. */
function select(root: Element, from: string, to: string, nth = 1): Range {
  const range = document.createRange();
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let seen = 0;
  let open = false;
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    let at = 0;
    while (!open && (at = node.data.indexOf(from, at)) >= 0) {
      seen += 1;
      if (seen === nth) { range.setStart(node, at); open = true; } else at += 1;
    }
    const end = open ? node.data.indexOf(to, node === range.startContainer ? range.startOffset : 0) : -1;
    if (end >= 0) { range.setEnd(node, end + to.length); return range; }
  }
  throw new Error(`Not in the text: ${from} … ${to}`);
}
afterEach(() => document.body.replaceChildren());

describe("a link to a passage", () => {
  it.each([
    ["a sentence with markup inside it", "How could", "be right", 1],
    ["a short phrase", "small, partially", "lit room", 1],
    ["words across two paragraphs", "still", "whole house", 1],
    ["a phrase said twice, the second time", "The Leech", "organized", 1],
    ["other scripts, accents and numbers", "Café", "300,000 years", 1],
  ])("comes back to %s", (_, from, to, nth) => {
    const root = page();
    const passage = passageFrom(root, select(root, from, to, nth))!;
    expect(passage.hash).toMatch(/^#passage-[^\s"<>]+$/);
    expect(findPassage(root, passage.hash)!.toString()).toBe(passage.range.toString());
  });

  it("tells a repeated phrase apart", () => {
    const root = page();
    const [first, second] = [1, 2].map((nth) => passageFrom(root, select(root, "The Leech", "is", nth))!);
    expect(first.hash).not.toBe(second.hash);
    const found = findPassage(root, second.hash)!;
    expect(found.startOffset).toBeGreaterThan(findPassage(root, first.hash)!.startOffset);
  });

  it("takes whole words, quotes what the page says, and leaves its buttons out", () => {
    const root = page();
    expect(passageFrom(root, select(root, "ow could a str", "life—"))!.quote).toBe("How could a stranger describe my life—");
    const range = document.createRange();
    range.selectNodeContents(root.querySelectorAll("p")[2]);
    expect(passageFrom(root, range)!.quote).toBe("The Leech is a behavior. The Leech is organized, protected, and repeated.");
  });

  it("still finds the passage after the rest of the piece is edited", () => {
    const root = page();
    const { hash } = passageFrom(root, select(root, "We are trained", "whole house"))!;
    const edited = page(TEXT.replace("The Lit Room", "A new heading").replace("a stranger", "someone I never met"));
    expect(findPassage(edited, hash)!.toString()).toMatch(/^We are trained.*whole house$/);
  });

  it("says so when the piece no longer holds the passage", () => {
    const root = page();
    expect(findPassage(root, "#passage-words-that-were-never-here")).toBeNull();
    expect(findPassage(root, "#passage-how-could-a..never-here")).toBeNull();
  });

  it("ignores a single word and an empty selection", () => {
    const root = page();
    expect(passageFrom(root, select(root, "stranger", "stranger"))).toBeNull();
    expect(passageFrom(root, document.createRange())).toBeNull();
  });

  it("names a sentence by its text the same way", () => {
    const root = page();
    for (const line of ["We are trained to confuse the one small, partially lit room for the whole house.", "The Leech is organized"]) {
      expect(findPassage(root, passageHash(line)!)!.toString()).toBe(line.replace(/\.$/, ""));
    }
    expect(passageHash("Word")).toBeNull();
  });

  it.each(["", "#", "#i-the-lit-room", "#passage-", "#passage-%E0%A4%A", "#passage-a-b~0", "#passage-a-b~99999"])("does not take %j for a passage", (hash) => {
    expect(isPassageHash(hash)).toBe(false);
  });
});
