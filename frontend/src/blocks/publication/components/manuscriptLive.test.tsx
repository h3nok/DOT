import { render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MarkdownManuscriptEditor } from "./MarkdownManuscriptEditor";

const TEXT = "Plain words.\n\nThe page says ==these words== plainly.\n\n==One line.==\n\n> **In plain language**\n>\n> The words.";
const editor = (showsMarks?: boolean, text = TEXT) => render(<MarkdownManuscriptEditor value={text} onChange={() => {}} showsMarks={showsMarks} />).container;

beforeEach(() => {
  class Observer { observe() {} unobserve() {} disconnect() {} }
  vi.stubGlobal("ResizeObserver", Observer);
  vi.stubGlobal("IntersectionObserver", Observer);
});
afterEach(() => { vi.unstubAllGlobals(); });

describe("the manuscript as its page will look", () => {
  it("sets the marks and hides their signs where the page shows them", () => {
    const page = editor();
    expect([...page.querySelectorAll(".cm-key-line")].map((mark) => mark.textContent)).toEqual(["these words", "One line."]);
    expect(page.querySelector(".cm-held-line")?.textContent).toBe("One line.");
    expect(page.querySelectorAll(".cm-callout-label")).toHaveLength(1);
    expect(page.querySelector(".cm-content")).not.toHaveTextContent("==");
  });

  it("keeps the signs in view where the page would print them", () => {
    const page = editor(false);
    expect(page.querySelector(".cm-key-line, .cm-held-line, .cm-callout-label")).toBeNull();
    expect(page.querySelector(".cm-content")).toHaveTextContent("The page says ==these words== plainly.");
  });

  it("keeps every sign of a formula, and still hides the signs of the words around it", () => {
    const page = editor(true, "Then *quietly* $\\mathit{RS}_{t} \\to \\mathit{P}_{t}$ and _so_ on.");
    expect(page.querySelector(".cm-content")).toHaveTextContent("Then quietly $\\mathit{RS}_{t} \\to \\mathit{P}_{t}$ and so on.");
  });
});
