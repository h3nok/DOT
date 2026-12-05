import { afterEach, describe, expect, it, vi } from "vitest";

import { bringBookOneIntoStudio, missingBookOneSections } from "./bookOneStudio";
import * as books from "../../../content/publications/dotBookOne";
import * as service from "../../../services/OrchestratorPublicationService";

vi.mock("../../../services/OrchestratorPublicationService", () => ({
  createPublicationProject: vi.fn(),
  createPublicationSection: vi.fn(),
  fetchPublicationProjects: vi.fn(),
  fetchPublicationSections: vi.fn(),
  setPublicationSectionBody: vi.fn(),
}));
vi.mock("../../../content/publications/dotBookOne", () => ({
  DOT_BOOK_ONE_SLUG: "digital-organism-theory",
  fetchSealedBookOneManifest: vi.fn(),
  fetchDotBookOneSection: vi.fn(),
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
