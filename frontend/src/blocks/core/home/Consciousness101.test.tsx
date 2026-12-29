import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { Consciousness101 } from "./Consciousness101";

describe("Consciousness101", () => {
  it("connects AMM’s social contract to DOT’s account of culture", () => {
    render(<MemoryRouter><Consciousness101 /></MemoryRouter>);
    const purpose = screen.getByRole("region", { name: "The social contract" });
    expect(within(purpose).getByText(/a safe home and a livelihood/)).toBeVisible();
    expect(within(purpose).getByRole("heading", { name: "How culture shapes us" })).toBeVisible();
    expect(within(purpose).getByText("Love is the condition in which Fear no longer governs you.")).toBeVisible();
    expect(within(purpose).queryByRole("list")).not.toBeInTheDocument();
    expect(purpose.querySelector("svg.home-concept-architecture")).toBeNull();
    expect(within(purpose).getByRole("link", { name: "Explore the proposed architecture" }))
      .toHaveAttribute("href", "#possibility-field");
    const book = within(purpose).getByRole("link", { name: "Book One · The Culture Inside You" });
    expect(book).toHaveAttribute("href", "/book/digital-organism-theory/the-painting#the-culture-inside-you");
    expect(book).toHaveClass("dot-button");
    const manifesto = within(purpose).getByRole("link", { name: "The American Millennial Manifesto" });
    expect(manifesto).toHaveAttribute("href", "/amm");
    expect(manifesto).toHaveAttribute("data-variant", "primary");
    expect(manifesto.querySelector(".amm-mark")).toBeInTheDocument();
  });
});
