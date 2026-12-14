import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it } from "vitest";

import { saveReadingPathProgress } from "../../attention-os/reader/readingPathProgress";
import type { DotBookOneManifest } from "../../content/publications/dotBookOne";
import BookLanding from "./BookLanding";

const manifest: DotBookOneManifest = {
  schema_version: "publication.release.v2",
  generated_at: "2026-08-12T00:00:00Z",
  source: { format: "docx", sha256: "test" },
  project: {
    id: "dot-book-one",
    owner_id: "henok",
    type: "book",
    series_title: "Digital Organism Theory",
    title: "Consciousness: A Digital Organism",
    subtitle: "Book One",
    author: "Henok Ghebrechristos",
    slug: "digital-organism-theory",
    visibility: "public",
  },
  release: {
    id: "v2",
    version: 2,
    status: "published",
    label: "Digital Edition",
    published_at: "2026-08-12T00:00:00Z",
    updated_at: "2026-08-12T00:00:00Z",
  },
  extent: { chapters: 1, words: 1200, equations: 0, references: 2 },
  reader_contract: {
    finite: true,
    autoplay: false,
    claim_levels: ["Observation", "Model", "Hypothesis", "Speculation"],
  },
  sections: [
    {
      id: "preface",
      order: 0,
      slug: "preface",
      kind: "preface",
      number: null,
      title: "The Observer Belongs in the Inquiry",
      subtitle: "The observer belongs in the inquiry.",
      part: "The Proposed Architecture",
      content_path: "sections/preface.md",
      word_count: 1200,
      reading_time_minutes: 6,
      related_concepts: [],
    },
  ],
};

describe("BookLanding", () => {
  beforeEach(() => window.localStorage.clear());

  it("presents one clear threshold before the finite book index", () => {
    render(
      <MemoryRouter>
        <BookLanding manifest={manifest} />
      </MemoryRouter>,
    );

    // The cover and proposition share one composition; the reader gets one
    // primary way into the complete edition rather than a second CTA section.
    expect(screen.getByText(/Personal experience is the starting point/)).toHaveTextContent(
      "The model remains open to evidence, challenge, and revision.",
    );
    expect(
      screen.getByText(/Under active construction · Book One is a working edition/),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "AI disclosure" })[0]).toHaveAttribute(
      "href",
      "/terms#ai-and-construction-disclosure",
    );
    expect(screen.getByRole("link", { name: /Begin with lived experience/ }))
      .toHaveAttribute(
        "href",
        "/book/digital-organism-theory/preface?path=start-where-you-live",
      );
    expect(screen.getByRole("link", { name: /Read in written order/ }))
      .toHaveAttribute(
        "href",
        "/book/digital-organism-theory/preface?path=start-with-the-architecture",
      );
    expect(screen.getByRole("link", { name: /PDF/ })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Consciousness: A Digital Organism",
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/DOT grew from nearly two decades/))
      .toHaveTextContent(/develop toward Love/);
    expect(screen.getByText(/DOT grew from nearly two decades/))
      .toHaveTextContent(/consciousness and the physical world/);
    expect(
      screen.queryByText("A life is shaped, acts, and is shaped again."),
    ).not.toBeInTheDocument();
    expect(screen.getByText("How claims are labelled")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /See the concepts/ })).toHaveAttribute(
      "href",
      "/academy#academy-concepts",
    );
    const contents = screen.getByRole("heading", { name: "Contents" });
    const guide = screen.getByRole("heading", { name: "How claims are labelled" });
    expect(contents.compareDocumentPosition(guide) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByRole("link", { name: /Browse the chapters/ })).toHaveAttribute("href", "#volume-contents");
    expect(screen.queryByText(/Illustrations appear beside/)).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Entrances/i })).not.toBeInTheDocument();
  });

  it("locates illustrations in their own released chapters when the edition supplies them", () => {
    render(
      <MemoryRouter>
        <BookLanding manifest={{ ...manifest, figures: [{
          id: "avatar-canvas", number: 1, title: "An embodied exchange", section: "preface",
          src: "figures/avatar-canvas.svg", width: 900, height: 900,
          caption: "The body and carried state remain connected.",
          alt: "The Avatar exchanges experience with the Canvas.", claimLevel: "DOT model",
        }] }} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("link", { name: /Figure 1 An embodied exchange/ })).toHaveAttribute(
      "href", "/book/digital-organism-theory/preface#figure-avatar-canvas",
    );
    expect(screen.getByText(/Illustrations appear beside/)).toBeInTheDocument();
  });

  it("continues an existing local reading path", () => {
    saveReadingPathProgress("start-where-you-live", "the-canvas");

    render(
      <MemoryRouter>
        <BookLanding manifest={manifest} />
      </MemoryRouter>,
    );

    expect(screen.getByRole("link", { name: /Continue reading/ })).toHaveAttribute(
      "href",
      "/book/digital-organism-theory/the-canvas?path=start-where-you-live",
    );
  });
});
