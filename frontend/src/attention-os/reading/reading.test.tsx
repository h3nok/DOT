import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReadingViews } from "./index";

const PIECE = [
  "Opening words. The first ==marked words== carry a qualifier.",
  "Second paragraph.",
  "**Hypothesis:** ==Awareness grows here.== More follows.",
  "## The turn",
  "==One line stands alone.==",
  "Fifth paragraph.",
  "Sixth paragraph.",
  "## References",
  "[1] A source.",
].join("\n\n");
const plain = PIECE.replaceAll("==", "");
const show = (content: string) => render(<ReadingViews title="Fixture" content={content} />);
const article = () => document.querySelector<HTMLElement>(".reading-article")!;

beforeEach(() => {
  document.documentElement.dataset.motion = "still";
  window.scrollTo = vi.fn();
  vi.stubGlobal("ResizeObserver", class { observe() {} unobserve() {} disconnect() {} });
});
afterEach(() => {
  delete document.documentElement.dataset.motion;
  vi.unstubAllGlobals();
});

describe("the ways to read a piece", () => {
  it("arrives at the full text, and offers nothing a short piece has no use for", () => {
    const { rerender } = show("One paragraph.\n\nAnother.");
    expect(screen.queryByRole("group", { name: "How to read this piece" })).toBeNull();
    rerender(<ReadingViews title="Fixture" content={plain} />);
    expect(screen.queryByRole("radio")).toBeNull();
    expect(screen.queryByText("What stayed with you?")).toBeNull();
    expect(screen.getByRole("button", { name: "One thought at a time" })).toBeVisible();
    rerender(<ReadingViews title="Fixture" content={PIECE} />);
    expect(screen.getByRole("radio", { name: "Full text" })).toBeChecked();
    expect(article()).not.toHaveAttribute("hidden");
  });

  it("folds to whole sentences in order, keeps the text in the page, and opens one passage at a time", () => {
    show(PIECE);
    fireEvent.click(screen.getByRole("radio", { name: "Key lines" }));
    expect(article()).toHaveAttribute("hidden");
    expect(article()).toHaveTextContent("Second paragraph.");
    const fold = document.querySelector<HTMLElement>(".key-lines")!;
    expect([...fold.querySelectorAll("[data-line]")].map((line) => line.textContent)).toEqual([
      "The first marked words carry a qualifier.", "Awareness grows here.", "One line stands alone.",
    ]);
    expect(within(fold).getByText("Hypothesis")).toBeInTheDocument();
    expect(within(fold).getByRole("heading", { name: "The turn" })).toBeInTheDocument();
    const [first, second] = within(fold).getAllByRole("button");
    fireEvent.click(first);
    expect(first).toHaveAccessibleName("Close passage");
    expect(within(fold).getByText(/Opening words\./)).toBeInTheDocument();
    fireEvent.click(second);
    expect(within(fold).queryByText(/Opening words\./)).toBeNull();
    fireEvent.click(within(fold).getByRole("button", { name: "Read on from here" }));
    expect(screen.getByRole("radio", { name: "Full text" })).toBeChecked();
    expect(document.activeElement).toHaveTextContent("Hypothesis: Awareness grows here. More follows.");
  });

  it("unfolds when the browser finds words in the folded text", () => {
    show(PIECE);
    fireEvent.click(screen.getByRole("radio", { name: "Key lines" }));
    fireEvent(article().querySelector("p")!, new Event("beforematch", { bubbles: true }));
    expect(article()).not.toHaveAttribute("hidden");
  });

  it("asks what stayed before the references, and keeps the answer to this page", () => {
    const request = vi.spyOn(globalThis, "fetch");
    show(PIECE);
    const heading = screen.getByRole("heading", { name: "What stayed with you?" });
    expect(heading.compareDocumentPosition(screen.getByRole("heading", { name: "References" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "My own words" } });
    fireEvent.click(screen.getByRole("button", { name: "Show the key lines" }));
    fireEvent.click(screen.getByRole("button", { name: "One line stands alone." }));
    expect(document.activeElement).toHaveTextContent("One line stands alone.");
    expect(request).not.toHaveBeenCalled();
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("My own words");
    request.mockRestore();
  });
});

describe("one thought at a time", () => {
  it("moves only when asked, stops at each section, and returns to the place reached", async () => {
    show(PIECE);
    fireEvent.click(screen.getByRole("button", { name: "One thought at a time" }));
    const view = await screen.findByRole("dialog", { name: "Fixture, one thought at a time" });
    const next = () => fireEvent.click(within(view).getByRole("button", { name: "Next" }));
    expect(within(view).getByText("1 of 3")).toBeVisible();
    fireEvent.click(within(view).getByRole("button", { name: "Back" }));
    expect(within(view).getByText("1 of 3")).toBeVisible();
    next(); next(); next();
    expect(within(view).getByRole("heading", { name: "End of the opening" })).toHaveFocus();
    fireEvent.click(within(view).getByRole("button", { name: "Continue to “The turn”" }));
    expect(within(view).getByRole("heading", { name: "The turn" })).toBeVisible();
    fireEvent.keyDown(view, { key: "ArrowRight" });
    expect(within(view).getByText("2 of 3")).toBeVisible();
    fireEvent.click(within(view).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    await waitFor(() => expect(document.activeElement).toHaveTextContent("Fifth paragraph."));
  });

  it("ends by saying so, with the same words the reader wrote on the page", async () => {
    show(PIECE);
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Kept words" } });
    fireEvent.click(screen.getByRole("button", { name: "One thought at a time" }));
    const view = await screen.findByRole("dialog");
    for (let step = 0; step < 7; step += 1) fireEvent.keyDown(view, { key: "ArrowRight" });
    expect(within(view).getByRole("heading", { name: "That is the whole piece." })).toHaveFocus();
    expect(within(view).getByRole("textbox")).toHaveValue("Kept words");
    expect(screen.getAllByText("What stayed with you?")).toHaveLength(1);
    fireEvent.keyDown(view, { key: "ArrowRight" });
    expect(within(view).getByRole("button", { name: "Next" })).toHaveAttribute("aria-disabled", "true");
  });

  it("starts again at the opening when the text changes under an open place", async () => {
    const { rerender } = show(PIECE);
    fireEvent.click(screen.getByRole("button", { name: "One thought at a time" }));
    const view = await screen.findByRole("dialog");
    for (let step = 0; step < 5; step += 1) fireEvent.click(within(view).getByRole("button", { name: "Next" }));
    const shorter = Array.from({ length: 7 }, (_, index) => `Paragraph ${index + 1} of a shorter piece.`).join("\n\n");
    rerender(<ReadingViews title="Fixture" content={shorter} />);
    fireEvent.click(await screen.findByRole("button", { name: "One thought at a time" }));
    expect(within(await screen.findByRole("dialog")).getByText("Paragraph 1 of a shorter piece.")).toBeInTheDocument();
  });

  it("shows reference links and struck words as words in a line", () => {
    show("A ==[marked phrase][a]== with ~~old~~ words.\n\nThe ==second==.\n\nThe ==third==.\n\n[a]: https://example.org");
    fireEvent.click(screen.getByRole("radio", { name: "Key lines" }));
    expect(document.querySelector(".key-lines [data-line]")?.textContent).toBe("A marked phrase with old words.");
  });

  it.each(["#", "##", "####"])("asks what stayed before a “%s References” heading", (level) => {
    show(`A ==first== line.\n\nA ==second== line.\n\nA ==third== line.\n\n${level} References\n\n[1] A source.`);
    const asked = screen.getByRole("heading", { name: "What stayed with you?" });
    expect(asked.compareDocumentPosition(screen.getByRole("heading", { name: "References" })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});
