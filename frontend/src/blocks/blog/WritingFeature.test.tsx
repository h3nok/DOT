import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import type { WritingEntry } from "./writingIndex";
import { HeroProposition } from "../core/home/HeroProposition";
import { HomeJourneyNav } from "../core/home/HomeJourneyNav";
import { WritingFeature } from "./WritingFeature";

const letter: WritingEntry = {
  key: "writing:awork_1", title: "Death by American Myth", summary: "The letter's own summary.", date: "2026-12-09",
  href: "/writing/awork_1", note: null, label: "The American Millennial Manifesto", format: "letter",
};
const essay: WritingEntry = { ...letter, key: "essay:e", title: "An essay", href: "/essays/e", label: "Essay", format: "essay", note: "6 min read" };

describe("the featured writing card", () => {
  it("names the newest letter, its series and date, and offers one way in", () => {
    render(<MemoryRouter><WritingFeature surface="home" featured={{ status: "ready", entry: letter, pinned: false, dismiss: vi.fn() }} /></MemoryRouter>);
    const screenRegion = screen.getByRole("region", { name: "Death by American Myth" });
    expect(screenRegion).toHaveAttribute("id", "latest-writing");
    expect(within(screenRegion).getByText("Latest letter")).toBeInTheDocument();
    expect(within(screenRegion).getByText("The American Millennial Manifesto")).toBeInTheDocument();
    expect(within(screenRegion).getByText("December 9, 2026")).toBeInTheDocument();
    expect(within(screenRegion).getByRole("link", { name: "Read the letter" })).toHaveAttribute("href", "/writing/awork_1");
    expect(within(screenRegion).getByRole("link", { name: "All writing" })).toHaveAttribute("href", "/blog");
  });

  it("says a piece is featured when the author chose it, and does not repeat the format as a series", () => {
    render(<MemoryRouter><WritingFeature surface="home" featured={{ status: "ready", entry: essay, pinned: true, dismiss: vi.fn() }} /></MemoryRouter>);
    expect(screen.getByText("Featured essay")).toBeInTheDocument();
    expect(screen.queryByText("Essay")).toBeNull();
    expect(screen.getByText("6 min read")).toBeInTheDocument();
  });

  it("holds a compact slot while the piece is still loading", () => {
    const { container } = render(<MemoryRouter><WritingFeature surface="home" featured={{ status: "loading" }} /></MemoryRouter>);
    const reserved = container.querySelector("#latest-writing");
    expect(reserved).toHaveAttribute("aria-busy", "true");
    expect(reserved).toBeEmptyDOMElement();
    expect(screen.queryByRole("region")).toBeNull();
  });

  it("gives AMM's piece a screen of its own, led by its artwork, with nothing to dismiss", () => {
    const cover = { src: "/calf.webp", alt: "A calf asleep in a velvet cell", width: 1672, height: 941 };
    render(<MemoryRouter><WritingFeature surface="amm" featured={{ status: "ready", entry: { ...letter, cover }, pinned: false, dismiss: vi.fn() }} /></MemoryRouter>);
    const piece = screen.getByRole("region", { name: letter.title });
    expect(piece).toHaveAttribute("id", "amm-latest-writing");
    expect(within(piece).getByRole("article")).toHaveAttribute("data-size", "screen");
    expect(within(piece).getByRole("img", { name: cover.alt })).toHaveAttribute("src", cover.src);
    expect(within(piece).getByRole("link", { name: "All AMM editions" })).toHaveAttribute("href", "/amm/editions");
    expect(within(piece).queryByText(letter.label)).toBeNull();
    expect(within(piece).queryByRole("button")).toBeNull();
  });

  it("returns focus to the page when the home card is dismissed", () => {
    const dismiss = vi.fn();
    render(<MemoryRouter>
      <WritingFeature surface="home" featured={{ status: "ready", entry: letter, pinned: false, dismiss }} />
      <h2 tabIndex={-1} id="consciousness-101-title">After the card</h2>
    </MemoryRouter>);
    fireEvent.click(screen.getByRole("button", { name: "Dismiss writing card" }));
    expect(dismiss).toHaveBeenCalledOnce();
    expect(screen.getByRole("heading", { name: "After the card" })).toHaveFocus();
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
