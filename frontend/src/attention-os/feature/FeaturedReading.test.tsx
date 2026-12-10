import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { FeaturedReading } from "./FeaturedReading";

const props = {
  headingId: "t", eyebrow: "Latest letter", series: "A series", title: "A title", summary: "Its own summary.",
  date: { iso: "2026-12-09", label: "9 December 2026" }, note: "Version 2", href: "/writing/a", action: "Read the letter",
  more: { to: "/blog", label: "All writing" },
};

describe("FeaturedReading", () => {
  it("offers one piece with its own words, its date and one way in", () => {
    render(<MemoryRouter><FeaturedReading {...props} /></MemoryRouter>);
    const article = screen.getByRole("article", { name: "A title" });
    expect(within(article).getByRole("heading", { level: 2, name: "A title" })).toBeInTheDocument();
    expect(within(article).getByRole("link", { name: "A title" })).toHaveAttribute("href", "/writing/a");
    expect(within(article).getByText("Its own summary.")).toBeInTheDocument();
    expect(within(article).getByText("9 December 2026")).toHaveAttribute("datetime", "2026-12-09");
    const actions = within(article).getByRole("navigation", { name: "Read the letter: A title" });
    expect(within(actions).getAllByRole("link").map(link => [link.textContent, link.getAttribute("href")])).toEqual([["Read the letter", "/writing/a"], ["All writing", "/blog"]]);
    expect(article.querySelector("img")).toBeNull();
  });

  it("shows the author's cover with its description", () => {
    render(<MemoryRouter><FeaturedReading {...props} cover={{ src: "/c.webp", alt: "A calf at the gate", width: 1600, height: 900 }} /></MemoryRouter>);
    expect(screen.getByRole("img", { name: "A calf at the gate" })).toHaveAttribute("src", "/c.webp");
  });
});
