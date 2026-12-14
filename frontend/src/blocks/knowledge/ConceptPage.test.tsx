import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, expect, it } from "vitest";

import ConceptPage from "./ConceptPage";
import { doctrineNodes, getDoctrineNode } from "../../content/doctrine/doctrineData";
import { CONCEPT_MOTIFS } from "../films/conceptFilms";
import { PublicPageTestProvider } from "../../test/PublicPageTestProvider";

function Where() {
  const { pathname, hash } = useLocation();
  return <p data-testid="where">{pathname + hash}</p>;
}

function renderConcept(id: string) {
  return render(
    <MemoryRouter initialEntries={[`/doctrine/${id}`]}>
      <Routes>
        <Route path="/doctrine/:nodeId" element={<ConceptPage />} />
        <Route path="/academy" element={<Where />} />
      </Routes>
    </MemoryRouter>,
    { wrapper: PublicPageTestProvider },
  );
}

describe("ConceptPage (ADR-0030, 2026-12-12)", () => {
  it("opens on the concept's film, whose title card is the page's heading, and plays nothing until asked", () => {
    const { container } = renderConcept("big-c");
    const node = getDoctrineNode("big-c")!;

    expect(screen.getByRole("heading", { level: 1, name: node.title })).toBeInTheDocument();
    expect(screen.getByRole("img", { name: CONCEPT_MOTIFS["big-c"].description })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: `Play the ${node.title} film (0:16, silent)` })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Pause film" })).toBeNull();
    expect(container.querySelector("audio, video, iframe")).toBeNull();

    const trail = screen.getByRole("navigation", { name: "Breadcrumb" });
    expect(within(trail).getByRole("link", { name: "Concepts" })).toHaveAttribute("href", "/academy#academy-concepts");
    expect(within(trail).getByText(`03 of ${doctrineNodes.length}`)).toHaveAttribute("aria-current", "page");

    fireEvent.click(screen.getByRole("button", { name: `Play the ${node.title} film (0:16, silent)` }));
    expect(screen.getByRole("button", { name: "Pause film" })).toBeInTheDocument();
  });

  it("gives the concept in full, its claim level, and the concepts it relates to", () => {
    renderConcept("big-c");
    const node = getDoctrineNode("big-c")!;

    expect(screen.getByRole("heading", { level: 2, name: "The concept in full" })).toBeInTheDocument();
    expect(screen.getByText(`Claim · ${node.source.claimLevel}`)).toBeInTheDocument();
    for (const paragraph of node.body.split("\n\n")) {
      expect(screen.getByText(paragraph.trim())).toBeInTheDocument();
    }
    const related = screen.getByRole("region", { name: "Related concepts" });
    const links = within(related).getAllByRole("link");
    expect(links.map((link) => link.getAttribute("href"))).toEqual(node.related.map((relation) => `/doctrine/${relation.to}`));
    expect(related).toHaveTextContent(`Rests on${getDoctrineNode(node.related[0].to)!.title}`);
  });

  it("leads on to the passage it derives from, with the neighbouring concepts and the list as quiet alternatives", () => {
    renderConcept("big-c");
    const node = getDoctrineNode("big-c")!;
    const index = doctrineNodes.indexOf(node);

    const next = screen.getByRole("navigation", { name: "Continue" });
    const links = within(next).getAllByRole("link");
    expect(links[0]).toHaveAccessibleName(`Read the passage · ${node.source.sectionTitle}`);
    expect(links[0]).toHaveAttribute("href", node.source.href);
    expect(within(next).getByRole("link", { name: `Previous: ${doctrineNodes[index - 1].title}` }))
      .toHaveAttribute("href", `/doctrine/${doctrineNodes[index - 1].id}`);
    expect(within(next).getByRole("link", { name: `Next: ${doctrineNodes[index + 1].title}` }))
      .toHaveAttribute("href", `/doctrine/${doctrineNodes[index + 1].id}`);
    expect(within(next).getByRole("link", { name: `All ${doctrineNodes.length} concepts` }))
      .toHaveAttribute("href", "/academy#academy-concepts");
  });

  it("offers no previous step on the first concept and no next step on the last", () => {
    const { unmount } = renderConcept(doctrineNodes[0].id);
    expect(screen.queryByRole("link", { name: /^Previous:/ })).toBeNull();
    unmount();
    renderConcept(doctrineNodes.at(-1)!.id);
    expect(screen.queryByRole("link", { name: /^Next:/ })).toBeNull();
  });

  it("sends an address for a concept the book lacks to the list of concepts", () => {
    renderConcept("culture");
    expect(screen.getByTestId("where")).toHaveTextContent("/academy#academy-concepts");
  });
});
