import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { FeaturedWritingState } from "../blog/useFeaturedWriting";
import { AmmLatestWriting } from "./AmmLatestWriting";

let state: FeaturedWritingState = { status: "loading" };
const asked: Array<{ series?: string }> = [];
vi.mock("../blog/useFeaturedWriting", () => ({
  useFeaturedWriting: (options: { series?: string }) => { asked.push(options); return state; },
}));

const letter = {
  key: "writing:awork_1", title: "Death by American Myth", summary: "The letter's own summary.", date: "2026-12-09",
  href: "/writing/awork_1", note: null, label: "The American Millennial Manifesto", format: "letter" as const,
};

describe("the AMM home's latest writing screen", () => {
  beforeEach(() => { asked.length = 0; });

  it("features the newest AMM piece, without restating the series, and leads to the editions", () => {
    state = { status: "ready", entry: letter, pinned: false };
    render(<MemoryRouter><AmmLatestWriting /></MemoryRouter>);
    expect(asked[0]).toEqual({ series: "The American Millennial Manifesto" });
    const region = screen.getByRole("region", { name: "Death by American Myth" });
    expect(region).toHaveAttribute("id", "amm-latest");
    expect(within(region).getByText("Latest letter")).toBeInTheDocument();
    expect(within(region).queryByText("The American Millennial Manifesto")).toBeNull();
    expect(within(region).getByRole("link", { name: "Read the letter" })).toHaveAttribute("href", "/writing/awork_1");
    expect(within(region).getByRole("link", { name: "All editions" })).toHaveAttribute("href", "/amm/editions");
  });

  it("says Featured when the author pinned it, holds its screen while loading, and is absent with nothing to show", () => {
    state = { status: "ready", entry: letter, pinned: true };
    const { rerender, container } = render(<MemoryRouter><AmmLatestWriting /></MemoryRouter>);
    expect(screen.getByText("Featured letter")).toBeInTheDocument();
    state = { status: "loading" };
    rerender(<MemoryRouter><AmmLatestWriting /></MemoryRouter>);
    expect(container.querySelector("#amm-latest")).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByRole("region")).toBeNull();
    state = { status: "none" };
    rerender(<MemoryRouter><AmmLatestWriting /></MemoryRouter>);
    expect(container.querySelector("#amm-latest")).toBeNull();
  });
});
