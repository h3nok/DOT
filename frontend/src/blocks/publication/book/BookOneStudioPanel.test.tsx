import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { BookOneStudioPanel } from "./BookOneStudioPanel";
import * as books from "../../../content/publications/dotBookOne";
import * as service from "../../../services/OrchestratorPublicationService";

vi.mock("../../../services/OrchestratorPublicationService", () => ({
  createPublicationProject: vi.fn(),
  createPublicationSection: vi.fn(),
  fetchPublicationProjects: vi.fn(),
  fetchPublicationReleases: vi.fn(),
  fetchPublicationSections: vi.fn(),
  setPublicationSectionBody: vi.fn(),
}));
vi.mock("../../../content/publications/dotBookOne", () => ({
  DOT_BOOK_ONE_ROUTE: "/book/digital-organism-theory",
  DOT_BOOK_ONE_SLUG: "digital-organism-theory",
  fetchDotBookOneSection: vi.fn(),
  fetchSealedBookOneManifest: vi.fn(),
}));
afterEach(() => vi.resetAllMocks());

const project = { id: "p1", slug: "digital-organism-theory", type: "book", visibility: "private", meta: { base_edition: 5 } };
const sealed = {
  sections: ["preface", "the-digital-organism", "the-decoupling-principle"].map((slug, order) => ({ slug, order, title: slug })),
};
const preface = { id: "s0", title: "The Observer Belongs in the Inquiry", body_ref: "drafts/preface.md", meta: { slug: "preface", kind: "preface" } };

function renderPanel() {
  return render(<MemoryRouter><BookOneStudioPanel project={project as never} /></MemoryRouter>);
}

describe("Book One on the Studio home", () => {
  it("offers to continue when the import stopped after the preface, instead of listing a one-section book", async () => {
    vi.mocked(service.fetchPublicationSections).mockResolvedValue([preface] as never);
    vi.mocked(service.fetchPublicationReleases).mockResolvedValue([]);
    vi.mocked(books.fetchSealedBookOneManifest).mockResolvedValue(sealed as never);
    renderPanel();

    expect(await screen.findByRole("button", { name: "Continue bringing Book One into Studio" })).toBeVisible();
    expect(screen.getByText(/1 of 3 sections are in Studio/)).toBeVisible();
    expect(screen.queryByRole("list", { name: "Contents" })).toBeNull();
  });

  it("lists the contents once every sealed section is in Studio", async () => {
    vi.mocked(service.fetchPublicationSections).mockResolvedValue(
      sealed.sections.map((section, index) => ({ id: `s${index}`, title: section.title, body_ref: `drafts/${section.slug}.md`, meta: { slug: section.slug } })) as never,
    );
    vi.mocked(service.fetchPublicationReleases).mockResolvedValue([]);
    vi.mocked(books.fetchSealedBookOneManifest).mockResolvedValue(sealed as never);
    renderPanel();

    expect(await screen.findByRole("list", { name: "Contents" })).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /bringing Book One into Studio/ })).toBeNull();
  });
});
