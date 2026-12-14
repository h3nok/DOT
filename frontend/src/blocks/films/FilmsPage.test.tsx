import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";

import FilmsPage from "./FilmsPage";
import { PublicPageTestProvider } from "../../test/PublicPageTestProvider";
import filmsData from "../../content/films.json";
import { doctrineNodes } from "../../content/doctrine/doctrineData";
import { CONCEPT_MOTIFS } from "./conceptFilms";

const renderFilmsPage = (initialEntry = "/academy/films") => {
  window.history.replaceState(null, "", initialEntry);
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <FilmsPage />
    </MemoryRouter>,
    { wrapper: PublicPageTestProvider },
  );
};

afterEach(() => {
  window.history.replaceState(null, "", "/");
});

describe("FilmsPage", () => {
  it("lists the concept films and marks Academy current in primary nav", () => {
    renderFilmsPage();

    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(
      within(screen.getByRole("navigation", { name: "Primary" })).getByRole(
        "link",
        { name: "Academy" },
      ),
    ).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));

    expect(screen.getByRole("heading", { level: 1, name: filmsData.title })).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { level: 2, name: "A short film for each concept" }),
    ).toBeInTheDocument();
    expect(screen.getByText(filmsData.conceptFilmsNote)).toBeInTheDocument();
  });

  it("offers one film for every concept, in order, each opening its concept's own page (ADR-0030)", () => {
    renderFilmsPage();

    const index = screen.getByRole("navigation", { name: "Concept films" });
    const items = within(index).getAllByRole("link");
    expect(items).toHaveLength(doctrineNodes.length);
    doctrineNodes.forEach((node, position) => {
      expect(items[position]).toHaveTextContent(node.title);
      expect(items[position]).toHaveTextContent(node.source.claimLevel);
      expect(items[position]).toHaveAttribute("href", `/doctrine/${node.id}`);
      expect(CONCEPT_MOTIFS[node.id]).toBeDefined();
    });
  });

  it("sends a shared film link to its concept's page, and ignores one for a concept that does not exist", () => {
    const { unmount } = render(
      <MemoryRouter initialEntries={["/academy/films?concept=big-c#screening-room"]}>
        <Routes>
          <Route path="/academy/films" element={<FilmsPage />} />
          <Route path="/doctrine/:nodeId" element={<p>Concept page</p>} />
        </Routes>
      </MemoryRouter>,
      { wrapper: PublicPageTestProvider },
    );
    expect(screen.getByText("Concept page")).toBeInTheDocument();
    unmount();

    renderFilmsPage("/academy/films?concept=culture");
    expect(screen.getByRole("heading", { level: 1, name: filmsData.title })).toBeInTheDocument();
  });

  it("plays nothing itself: no media elements, players, or sound controls", () => {
    const { container } = renderFilmsPage();

    expect(container.querySelector("audio, video, iframe, canvas")).toBeNull();
    expect(container.querySelector(".films-play-hero-btn")).toBeNull();
    expect(screen.queryByRole("button", { name: /play|voiceover|mute|unmute/i })).toBeNull();
  });

  it("enforces Law 9: loads zero third-party iframes and offers YouTube only as a link", () => {
    const { container } = renderFilmsPage();

    expect(container.querySelector("iframe")).toBeNull();
    expect(screen.getByText(filmsData.privacyNote)).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /@dotheory on YouTube/ }),
    ).toHaveAttribute("href", "https://www.youtube.com/@dotheory");
  });

  it("lets each series episode open its concept's film, on the concept's page", () => {
    renderFilmsPage();

    expect(screen.getByRole("link", { name: "Watch the film: Limits and Unpaid Debts" }))
      .toHaveAttribute("href", "/doctrine/limits-and-debts");
    expect(screen.getByRole("link", { name: "Concepts" })).toHaveAttribute("href", "/academy#academy-concepts");
  });

  it("presents the 3 finite @dotheory channel streams and ends with a finite completion boundary (Law 3)", () => {
    renderFilmsPage();

    for (const stream of filmsData.streams) {
      expect(
        screen.getByRole("heading", { level: 3, name: stream.title }),
      ).toBeInTheDocument();
    }

    expect(screen.getByText(filmsData.completionNote)).toBeInTheDocument();
  });
});
