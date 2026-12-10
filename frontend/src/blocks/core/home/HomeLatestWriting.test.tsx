import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";

import type { WritingEntry } from "../../blog/writingIndex";
import { HeroProposition } from "./HeroProposition";
import { HomeJourneyNav } from "./HomeJourneyNav";
import { HomeLatestWriting } from "./HomeLatestWriting";

const letter: WritingEntry = {
  key: "writing:awork_1", title: "Death by American Myth", summary: "The letter's own summary.", date: "2026-12-09",
  href: "/writing/awork_1", note: null, label: "The American Millennial Manifesto", format: "letter",
};
const essay: WritingEntry = { ...letter, key: "essay:e", title: "An essay", href: "/essays/e", label: "Essay", format: "essay", note: "6 min read" };

describe("the home page's writing screen", () => {
  it("names the newest letter, its series and date, and offers one way in", () => {
    render(<MemoryRouter><HomeLatestWriting entry={letter} pinned={false} /></MemoryRouter>);
    const screenRegion = screen.getByRole("region", { name: "Death by American Myth" });
    expect(screenRegion).toHaveAttribute("id", "latest-writing");
    expect(within(screenRegion).getByText("Latest letter")).toBeInTheDocument();
    expect(within(screenRegion).getByText("The American Millennial Manifesto")).toBeInTheDocument();
    expect(within(screenRegion).getByText("December 9, 2026")).toBeInTheDocument();
    expect(within(screenRegion).getByRole("link", { name: "Read the letter" })).toHaveAttribute("href", "/writing/awork_1");
    expect(within(screenRegion).getByRole("link", { name: "All writing" })).toHaveAttribute("href", "/blog");
  });

  it("says a piece is featured when the author chose it, and does not repeat the format as a series", () => {
    render(<MemoryRouter><HomeLatestWriting entry={essay} pinned /></MemoryRouter>);
    expect(screen.getByText("Featured essay")).toBeInTheDocument();
    expect(screen.queryByText("Essay")).toBeNull();
    expect(screen.getByText("6 min read")).toBeInTheDocument();
  });

  it("holds its screen, unnamed and busy, while the piece is still loading", () => {
    const { container } = render(<MemoryRouter><HomeLatestWriting /></MemoryRouter>);
    const reserved = container.querySelector("#latest-writing");
    expect(reserved).toHaveAttribute("aria-busy", "true");
    expect(reserved).toBeEmptyDOMElement();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("is named in the hero and the page map only when there is a piece", () => {
    const { rerender } = render(<MemoryRouter><HeroProposition latest="Read the latest letter" /><HomeJourneyNav writing="Latest writing" /></MemoryRouter>);
    expect(screen.getByRole("link", { name: "Read the latest letter" })).toHaveAttribute("href", "#latest-writing");
    const map = screen.getByRole("navigation", { name: "On this page" });
    expect(within(map).getAllByRole("link").map(link => link.getAttribute("href")).slice(0, 3)).toEqual(["#threshold", "#latest-writing", "#consciousness-101"]);
    rerender(<MemoryRouter><HeroProposition /><HomeJourneyNav /></MemoryRouter>);
    expect(screen.queryByRole("link", { name: /Read the latest/ })).toBeNull();
    expect(within(screen.getByRole("navigation", { name: "On this page" })).queryByRole("link", { name: "Latest writing" })).toBeNull();
  });
});
