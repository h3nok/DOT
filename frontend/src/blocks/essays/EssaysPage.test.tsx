import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import EssayPage from "./EssayPage";
import { PublicPageTestProvider } from "../../test/PublicPageTestProvider";
import EssaysPage from "./EssaysPage";
import type { EssaySummary } from "../../content/essays/essays";

const FEAR: EssaySummary = {
  slug: "fear-narrows",
  title: "Fear narrows",
  summary: "Why fear shrinks what feels possible.",
  published: "2026-10-01",
  updated: null,
  levels: ["model", "observation"],
  concepts: ["fear-gating"],
  words: 880,
  readingMinutes: 4,
};
const MACHINES: EssaySummary = {
  ...FEAR,
  slug: "language-models",
  title: "Is a language model a Digital Organism?",
  summary: "What DOT's definition says about machines.",
  published: "2026-10-14",
  levels: ["hypothesis"],
  concepts: [],
};

function serve(essays: EssaySummary[]) {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.endsWith("/essays/index.json")) {
      return new Response(JSON.stringify({ schema: "dot.essays.v1", essays }));
    }
    if (url.endsWith("/essays/fear-narrows.md")) {
      return new Response("When fear governs, fewer responses feel available.\n\n## Why");
    }
    return new Response("Not found", { status: 404 });
  });
}

afterEach(() => {
  vi.restoreAllMocks();
});

const openAt = (path: string) =>
  render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/essays" element={<EssaysPage />} />
        <Route path="/blog" element={<h1>Writing archive</h1>} />
        <Route path="/essays/:slug" element={<EssayPage />} />
      </Routes>
    </MemoryRouter>, { wrapper: PublicPageTestProvider },
  );

describe("EssaysPage", () => {
  it("takes an old archive link to the common writing archive", async () => {
    openAt("/essays");
    expect(await screen.findByRole("heading", { name: "Writing archive" })).toBeInTheDocument();
  });
});

describe("EssayPage", () => {
  it("shows a post banner, credit, author, and named series without changing its text", async () => {
    serve([{ ...FEAR, format: "letter", series: "The American Millennial Manifesto", cover: { src: "/essay-media/fear-narrows/cover.webp", alt: "A landscape", caption: "Image by its creator", width: 1600, height: 900 } }]);
    openAt("/essays/fear-narrows");
    const image = await screen.findByRole("img", { name: "A landscape" });
    expect(image).toHaveAttribute("width", "1600");
    expect(image).toHaveAttribute("fetchpriority", "high");
    expect(screen.getByText("Image by its creator")).toBeVisible();
    expect(within(screen.getByRole("article")).getByText("The American Millennial Manifesto")).toBeVisible();
    expect(screen.getByText("End of letter")).toBeVisible();
    expect(screen.getByText(/fewer responses feel available/)).toBeVisible();
  });
  it("reads the essay, then stops at what it builds on and a way to answer it", async () => {
    serve([MACHINES, FEAR]);
    openAt("/essays/fear-narrows");

    expect(await screen.findByRole("heading", { level: 1, name: "Fear narrows" })).toBeInTheDocument();
    expect(screen.getByText(/fewer responses feel available/)).toBeInTheDocument();

    const buildsOn = within(screen.getByRole("region", { name: "Builds on" }));
    expect(buildsOn.getByRole("link", { name: "The Fear-Gating Principle" })).toHaveAttribute(
      "href",
      "/doctrine/fear-gating",
    );
    expect(screen.getByRole("region", { name: "Respond" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All writing" })).toHaveAttribute("href", "/blog");
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("link", { name: "Writing" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));
    // It can be passed on from its byline and from its end.
    expect(screen.getAllByRole("button", { name: "Share: Fear narrows" })).toHaveLength(2);
    expect(screen.getByText("End of essay")).toBeInTheDocument();
    // No "read next": the essay ends where its text ends (L2).
    expect(screen.queryByText(/read next|you might also/i)).toBeNull();
    expect(document.title).toBe("Fear narrows — Henok Ghebrechristos");
  });

  it("answers an unknown address without guessing", async () => {
    serve([FEAR]);
    openAt("/essays/not-written");

    expect(
      await screen.findByRole("heading", { name: "No essay has this address." }),
    ).toBeInTheDocument();
  });
});
