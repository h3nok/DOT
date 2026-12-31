import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { liveBookManifest, manuscriptBookManifest } from "./bookLiveEdition.js";
import type { BookOneManuscript, DotBookOneManifest } from "./dotBookOne";
import type { PublicationReleaseManifest } from "../../services/OrchestratorPublicationService";

const sealed = JSON.parse(readFileSync("public/publications/henok/digital-organism-theory/v5/manifest.json", "utf8")) as DotBookOneManifest;

const delivery = (overrides: Partial<PublicationReleaseManifest["release"]> = {}, base = 5): PublicationReleaseManifest => ({
  schema_version: "publication.release.v1",
  generated_at: "2026-12-02T00:00:00Z",
  project: { id: "p", owner_id: "henok", type: "book", title: sealed.project.title, slug: "digital-organism-theory", status: "published", visibility: "public", meta: { base_edition: base } },
  release: { id: "r", project_id: "p", version: 1, slug: "digital-organism-theory", status: "published", manifest_key: "k", rendered_at: null, published_at: "2026-12-02T00:00:00Z", revoked_at: null, ...overrides },
  sections: [
    { id: "b", parent_id: null, order: 1, title: "The Digital Organism", body_ref: "releases/b.md", status: "draft", meta: { slug: "the-digital-organism", kind: "chapter", number: 1, word_count: 900, core_word_count: 700, reading_time_minutes: 4 } },
    { id: "a", parent_id: null, order: 0, title: "Preface", body_ref: "releases/a.md", status: "draft", meta: { slug: "preface", kind: "preface", word_count: 100 } },
  ],
});

describe("Book One's live edition", () => {
  it("numbers a Studio release after the sealed edition and reads its sections from the release", () => {
    const live = liveBookManifest(sealed, delivery())!;
    expect(live.release.version).toBe(6);
    expect(live.sections.map(section => section.slug)).toEqual(["preface", "the-digital-organism"]);
    expect(live.sections[1]).toMatchObject({ body_ref: "releases/b.md", number: 1, core_word_count: 700, reading_time_minutes: 4 });
    expect(live.extent).toMatchObject({ chapters: 1, words: 1000 });
    expect(live.cover).toEqual(sealed.cover);
    expect(live.figures?.every(figure => !figure.section || ["preface", "the-digital-organism"].includes(figure.section))).toBe(true);
    expect(live.artifacts?.pdf_edition).toBe(5);
  });

  it("keeps the sealed edition when the Studio release is not newer, revoked, or not Book One's", () => {
    expect(liveBookManifest(sealed, delivery({}, 4))).toBeNull();
    expect(liveBookManifest(sealed, delivery({ revoked_at: "2026-12-03T00:00:00Z" }))).toBeNull();
    const unmarked = delivery();
    unmarked.project.meta = {};
    expect(liveBookManifest(sealed, unmarked)).toBeNull();
    expect(liveBookManifest(sealed, null)).toBeNull();
  });

  it("leaves out what the loaded manuscript set aside, and takes its counts and reading contract from the manuscript", () => {
    const release = delivery();
    release.sections.push({ id: "c", parent_id: null, order: 1000, title: "The Research Program", body_ref: "releases/c.md", status: "withdrawn", meta: { slug: "the-research-program", kind: "chapter", number: 7, word_count: 3863 } });
    release.project.meta = { base_edition: 5, illustrated: false, extent: { equations: 6, references: 0, depth_passages: 0 }, reader_contract: { finite: true, autoplay: false, claim_levels: [] } };
    const live = liveBookManifest(sealed, release)!;
    expect(live.sections.map(section => section.slug)).toEqual(["preface", "the-digital-organism"]);
    expect(live.extent).toMatchObject({ chapters: 1, words: 1000, equations: 6, references: 0, depth_passages: 0 });
    expect(live.reader_contract).toEqual({ finite: true, autoplay: false, claim_levels: [] });
    expect(live.figures).toEqual([]);
  });

  it("is not a Studio edition when every section has been set aside", () => {
    const release = delivery();
    release.sections.forEach(section => { section.status = "withdrawn"; });
    expect(liveBookManifest(sealed, release)).toBeNull();
  });
});

describe("the edition the site ships with (ADR-0073)", () => {
  const manuscript = JSON.parse(readFileSync("public/publications/henok/digital-organism-theory/manuscript-6/manifest.json", "utf8")) as BookOneManuscript;

  it("lays the author's manuscript over the sealed edition as the next version", () => {
    const shipped = manuscriptBookManifest(sealed, manuscript)!;
    expect(shipped.release.version).toBe(6);
    expect(shipped.source.format).toBe("manuscript");
    expect(shipped.sections.map(section => section.slug)).toEqual(manuscript.sections.map(section => section.slug));
    expect(shipped.sections.every(section => section.manuscript === manuscript.id && !section.body_ref)).toBe(true);
    expect(shipped.extent).toMatchObject({ chapters: 6, references: manuscript.extent.references, depth_passages: 0 });
    expect(shipped.reader_contract.claim_levels).toEqual([]);
    expect(shipped.figures).toEqual(manuscript.figures);
    // The cover and the PDF stay the sealed edition's, and readers are told which version the PDF holds.
    expect(shipped.cover).toEqual(sealed.cover);
    expect(shipped.artifacts?.pdf_edition).toBe(5);
  });

  it("leaves the sealed edition in place without a newer manuscript", () => {
    expect(manuscriptBookManifest(sealed, null)).toBeNull();
    expect(manuscriptBookManifest(sealed, { ...manuscript, edition: 5 })).toBeNull();
    expect(manuscriptBookManifest(sealed, { ...manuscript, sections: [] })).toBeNull();
  });

  it("gives way to a Studio release only when the release is newer, and keeps naming the PDF's version", () => {
    const shipped = manuscriptBookManifest(sealed, manuscript)!;
    // A release from a project still numbered from version 5 is version 6: not newer than what ships.
    expect(liveBookManifest(shipped, delivery())).toBeNull();
    const edited = liveBookManifest(shipped, delivery({}, 6))!;
    expect(edited.release.version).toBe(7);
    expect(edited.artifacts?.pdf_edition).toBe(5);
    expect(edited.figures?.every(figure => ["preface", "the-digital-organism"].includes(figure.section ?? ""))).toBe(true);
  });
});
