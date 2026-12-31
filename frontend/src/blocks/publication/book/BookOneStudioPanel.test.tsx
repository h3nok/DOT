import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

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
  updatePublicationProject: vi.fn(),
  updatePublicationSection: vi.fn(),
}));
vi.mock("../../../content/publications/dotBookOne", () => ({
  DOT_BOOK_ONE_ROUTE: "/book/digital-organism-theory",
  DOT_BOOK_ONE_SLUG: "digital-organism-theory",
  fetchBookOneManuscript: vi.fn(),
  fetchBookOneManuscriptSection: vi.fn(),
  fetchDotBookOneSection: vi.fn(),
  fetchBookOneBaseEdition: vi.fn(),
}));
// No manuscript is offered unless a test ships one.
beforeEach(() => {
  vi.mocked(books.fetchBookOneManuscript).mockResolvedValue(null);
  vi.mocked(books.fetchBookOneBaseEdition).mockResolvedValue(sealed as never);
});
afterEach(() => vi.resetAllMocks());

const project = { id: "p1", slug: "digital-organism-theory", type: "book", visibility: "private", meta: { base_edition: 5 } };
const sealed = {
  release: { version: 5 },
  sections: ["preface", "the-digital-organism", "the-decoupling-principle"].map((slug, order) => ({ slug, order, title: slug })),
};
const preface = { id: "s0", title: "The Observer Belongs in the Inquiry", body_ref: "drafts/preface.md", meta: { slug: "preface", kind: "preface" } };

function renderPanel(shown: unknown = project) {
  return render(<MemoryRouter><BookOneStudioPanel project={shown as never} /></MemoryRouter>);
}

const manuscript = {
  id: "m6",
  edition: 6,
  label: "Corrected edition",
  prepared_at: "2026-12-31",
  sections: ["preface", "the-digital-organism", "coda"].map((slug, order) => ({ slug, order, title: slug })),
};
const inStudio = (status = "draft") => sealed.sections.map((section, index) => ({
  id: `s${index}`, title: section.title, status, body_ref: `drafts/${section.slug}.md`, meta: { slug: section.slug },
}));

describe("Book One on the Studio home", () => {
  it("offers to continue when the import stopped after the preface, instead of listing a one-section book", async () => {
    vi.mocked(service.fetchPublicationSections).mockResolvedValue([preface] as never);
    vi.mocked(service.fetchPublicationReleases).mockResolvedValue([]);
    vi.mocked(books.fetchBookOneBaseEdition).mockResolvedValue(sealed as never);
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
    vi.mocked(books.fetchBookOneBaseEdition).mockResolvedValue(sealed as never);
    renderPanel();

    expect(await screen.findByRole("list", { name: "Contents" })).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    expect(screen.queryByRole("button", { name: /bringing Book One into Studio/ })).toBeNull();
  });

  it("offers the corrected edition, says what loading it changes, and asks before replacing anything", async () => {
    vi.mocked(service.fetchPublicationSections).mockResolvedValue(inStudio() as never);
    vi.mocked(service.fetchPublicationReleases).mockResolvedValue([]);
    vi.mocked(books.fetchBookOneBaseEdition).mockResolvedValue(sealed as never);
    vi.mocked(books.fetchBookOneManuscript).mockResolvedValue(manuscript as never);
    renderPanel();

    expect(await screen.findByText(
      "The corrected edition is ready: 3 sections. Loading it replaces the text of 2 sections now in Studio, adds 1 section and sets aside 1 section that this edition does not have. Earlier text stays stored, and readers see nothing new until you release.",
    )).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Load the corrected edition into Studio" }));
    expect(screen.getByRole("button", { name: "Load it now" })).toBeVisible();
    expect(screen.getByRole("button", { name: "Not now" })).toBeVisible();
    expect(service.setPublicationSectionBody).not.toHaveBeenCalled();
  });

  it("stops offering a manuscript once it is in Studio, and lists only what belongs to the edition", async () => {
    const loaded = { ...project, meta: { base_edition: 5, manuscript: { id: "m6", edition: 6, loaded_at: "2026-12-31T00:00:00Z" } } };
    const sections = inStudio();
    sections[2].status = "withdrawn";
    vi.mocked(service.fetchPublicationSections).mockResolvedValue(sections as never);
    vi.mocked(service.fetchPublicationReleases).mockResolvedValue([]);
    vi.mocked(books.fetchBookOneBaseEdition).mockResolvedValue(sealed as never);
    vi.mocked(books.fetchBookOneManuscript).mockResolvedValue(manuscript as never);
    renderPanel(loaded);

    expect(await screen.findByRole("list", { name: "Contents" })).toBeVisible();
    expect(screen.getAllByRole("listitem")).toHaveLength(2);
    expect(screen.getByText("1 section of version 5 is set aside and is not part of this edition.")).toBeVisible();
    expect(screen.queryByRole("button", { name: /Load the corrected edition/ })).toBeNull();
  });
});
