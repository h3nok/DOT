import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ReadingBar } from "./ReadingBar";

function scrollTo(y: number) {
  act(() => {
    Object.defineProperty(window, "scrollY", { configurable: true, value: y });
    window.dispatchEvent(new Event("scroll"));
  });
}

describe("ReadingBar", () => {
  beforeEach(() => {
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(9000);
    scrollTo(0);
  });
  afterEach(() => { vi.restoreAllMocks(); scrollTo(0); });

  it("steps aside while the reader moves down and returns on the way up and at either end", () => {
    render(<ReadingBar><a href="/book">Contents</a></ReadingBar>);
    const bar = screen.getByRole("banner");
    expect(bar).not.toHaveAttribute("data-away");
    scrollTo(900);
    expect(bar).toHaveAttribute("data-away");
    // It leaves the screen, not the page: a keyboard or a screen reader still finds it.
    expect(screen.getByRole("link", { name: "Contents" })).toBeInTheDocument();
    scrollTo(700);
    expect(bar).not.toHaveAttribute("data-away");
    scrollTo(1200);
    expect(bar).toHaveAttribute("data-away");
    scrollTo(8200);
    expect(bar).not.toHaveAttribute("data-away");
  });

  it("does not answer to a tremor", () => {
    render(<ReadingBar>Bar</ReadingBar>);
    scrollTo(900);
    scrollTo(897);
    expect(screen.getByRole("banner")).toHaveAttribute("data-away");
  });
});
