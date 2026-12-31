import { afterEach, describe, expect, it, vi } from "vitest";

import { bringBookOneIntoStudio, loadManuscriptIntoStudio, missingBookOneSections, planManuscriptLoad } from "./bookOneStudio";
import * as books from "../../../content/publications/dotBookOne";
import * as service from "../../../services/OrchestratorPublicationService";

vi.mock("../../../services/OrchestratorPublicationService", () => ({
  createPublicationProject: vi.fn(),
  createPublicationSection: vi.fn(),
  fetchPublicationProjects: vi.fn(),
  fetchPublicationSections: vi.fn(),
  setPublicationSectionBody: vi.fn(),
  updatePublicationProject: vi.fn(),
  updatePublicationSection: vi.fn(),
}));
vi.mock("../../../content/publications/dotBookOne", () => ({
  DOT_BOOK_ONE_SLUG: "digital-organism-theory",
  fetchSealedBookOneManifest: vi.fn(),
  fetchDotBookOneSection: vi.fn(),
  fetchBookOneManuscriptSection: vi.fn(),
}));
afterEach(() => vi.resetAllMocks());

const manifest = {
  project: { title: "Book", series_title: "DOT", subtitle: "Sub", author: "A" },
  release: { id: "v5", version: 5, label: "Digital edition" },
  reader_contract: {},
  sections: [
    { slug: "preface", title: "Preface", order: 0, kind: "preface", number: null, subtitle: null, part: "", word_count: 1, reading_time_minutes: 1, related_concepts: [] },
    { slug: "one", title: "One", order: 1, kind: "chapter", number: 1, subtitle: "S", part: "P", word_count: 2, reading_time_minutes: 1, related_concepts: [] },
  ],
};

describe("bringing Book One into Studio", () => {
  it("resumes an interrupted import without touching chapters already in Studio", async () => {
    vi.mocked(books.fetchSealedBookOneManifest).mockResolvedValue(manifest as never);
    vi.mocked(books.fetchDotBookOneSection).mockImplementation(async section => `# ${section.title}`);
    vi.mocked(service.fetchPublicationProjects).mockResolvedValue([{ id: "p1", slug: "digital-organism-theory", type: "book" }] as never);
    vi.mocked(service.fetchPublicationSections).mockResolvedValue([
      { id: "s-pre", body_ref: "drafts/edited.md", meta: { slug: "preface" } },
      { id: "s-one", body_ref: null, meta: { slug: "one" } },
    ] as never);

    expect(await bringBookOneIntoStudio()).toBe("p1");
    expect(service.createPublicationProject).not.toHaveBeenCalled();
    expect(service.createPublicationSection).not.toHaveBeenCalled();
    expect(service.setPublicationSectionBody).toHaveBeenCalledTimes(1);
    expect(service.setPublicationSectionBody).toHaveBeenCalledWith("s-one", "# One");
  });

  it("creates a private project marked with its base edition", async () => {
    vi.mocked(books.fetchSealedBookOneManifest).mockResolvedValue(manifest as never);
    vi.mocked(books.fetchDotBookOneSection).mockResolvedValue("text");
    vi.mocked(service.fetchPublicationProjects).mockResolvedValue([]);
    vi.mocked(service.createPublicationProject).mockResolvedValue({ id: "p2" } as never);
    vi.mocked(service.fetchPublicationSections).mockResolvedValue([]);
    vi.mocked(service.createPublicationSection).mockImplementation(async (_project, payload) => ({ id: `s-${payload.meta?.slug}` }) as never);

    await bringBookOneIntoStudio();
    expect(service.createPublicationProject).toHaveBeenCalledWith(expect.objectContaining({ slug: "digital-organism-theory", visibility: "private", meta: expect.objectContaining({ base_edition: 5 }) }));
    expect(service.createPublicationSection).toHaveBeenCalledWith("p2", expect.objectContaining({ title: "One", meta: expect.objectContaining({ slug: "one", kind: "chapter", subtitle: "S" }) }));
    expect(service.setPublicationSectionBody).toHaveBeenCalledTimes(2);
  });
});

describe("what Studio still lacks of Book One", () => {
  it("names every sealed section that has no body in Studio, so a stopped import never looks finished", () => {
    const prefaceOnly = [{ body_ref: "drafts/preface.md", meta: { slug: "preface" } }];
    expect(missingBookOneSections(manifest as never, prefaceOnly).map(section => section.slug)).toEqual(["one"]);
    expect(missingBookOneSections(manifest as never, [...prefaceOnly, { body_ref: null, meta: { slug: "one" } }])).toHaveLength(1);
    expect(missingBookOneSections(manifest as never, [...prefaceOnly, { body_ref: "drafts/one.md", meta: { slug: "one" } }])).toEqual([]);
  });
});

const manuscript = {
  id: "m6",
  edition: 6,
  label: "Corrected edition",
  prepared_at: "2026-12-31",
  extent: { chapters: 0, words: 2, equations: 0, references: 0 },
  reader_contract: { finite: true, autoplay: false, claim_levels: [] },
  sections: [
    { slug: "preface", title: "Preface", order: 0, kind: "preface", number: null, subtitle: null, part: "A", word_count: 1, reading_time_minutes: 1, related_concepts: [], content_path: "sections/preface.md" },
    { slug: "coda", title: "Closing", order: 1, kind: "coda", number: null, subtitle: null, part: "B", word_count: 1, reading_time_minutes: 1, related_concepts: [], content_path: "sections/coda.md" },
  ],
};

describe("loading the repository's manuscript into Studio", () => {
  it("states what a load would change before anything is changed", () => {
    expect(planManuscriptLoad(manuscript as never, [
      { status: "draft", meta: { slug: "preface" } },
      { status: "draft", meta: { slug: "references" } },
      { status: "withdrawn", meta: { slug: "equation-guide" } },
    ])).toEqual({ replace: 1, add: 1, setAside: 1 });
  });

  it("replaces, adds and sets aside, and marks the project last so an interrupted load can be repeated", async () => {
    vi.mocked(service.fetchPublicationProjects).mockResolvedValue([{ id: "p1", slug: "digital-organism-theory", type: "book", meta: { base_edition: 5 } }] as never);
    vi.mocked(service.fetchPublicationSections).mockResolvedValue([
      { id: "s-pre", body_ref: "drafts/old.md", status: "draft", meta: { slug: "preface", core_word_count: 99, depth_passages: 3 } },
      { id: "s-ref", body_ref: null, status: "draft", meta: { slug: "references" } },
    ] as never);
    vi.mocked(service.updatePublicationSection).mockImplementation(async id => ({ id }) as never);
    vi.mocked(service.createPublicationSection).mockImplementation(async (_project, payload) => ({ id: `s-${payload.meta?.slug}` }) as never);
    vi.mocked(books.fetchBookOneManuscriptSection).mockImplementation(async section => `text of ${section.content_path}`);

    expect(await loadManuscriptIntoStudio(manuscript as never)).toBe("p1");

    expect(service.updatePublicationSection).toHaveBeenCalledWith("s-pre", expect.objectContaining({
      title: "Preface", order: 0, status: "draft",
      meta: expect.objectContaining({ slug: "preface", core_word_count: 1, depth_passages: 0 }),
    }));
    expect(service.setPublicationSectionBody).toHaveBeenCalledWith("s-pre", "text of sections/preface.md");
    expect(service.createPublicationSection).toHaveBeenCalledWith("p1", expect.objectContaining({ title: "Closing", order: 1 }));
    expect(service.setPublicationSectionBody).toHaveBeenCalledWith("s-coda", "text of sections/coda.md");
    // The sealed edition's section the manuscript does not have is kept, given a body, and set aside.
    expect(service.setPublicationSectionBody).toHaveBeenCalledWith("s-ref", "This section is not part of this edition.");
    expect(service.updatePublicationSection).toHaveBeenCalledWith("s-ref", { status: "withdrawn", order: 1000 });
    expect(service.updatePublicationProject).toHaveBeenCalledTimes(1);
    expect(service.updatePublicationProject).toHaveBeenCalledWith("p1", { meta: expect.objectContaining({
      base_edition: 5, illustrated: false, reader_contract: manuscript.reader_contract,
      manuscript: expect.objectContaining({ id: "m6", edition: 6 }),
    }) });
    const marked = vi.mocked(service.updatePublicationProject).mock.invocationCallOrder[0];
    expect(Math.max(...vi.mocked(service.setPublicationSectionBody).mock.invocationCallOrder)).toBeLessThan(marked);
  });

  it("refuses a manuscript that is already in Studio, because the text there is now the author's edit", async () => {
    vi.mocked(service.fetchPublicationProjects).mockResolvedValue([{
      id: "p1", slug: "digital-organism-theory", type: "book",
      meta: { base_edition: 5, manuscript: { id: "m6", edition: 6, loaded_at: "2026-12-31T00:00:00Z" } },
    }] as never);

    await expect(loadManuscriptIntoStudio(manuscript as never)).rejects.toThrow(/already in Studio/);
    expect(service.setPublicationSectionBody).not.toHaveBeenCalled();
    expect(service.updatePublicationSection).not.toHaveBeenCalled();
  });
});
