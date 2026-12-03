import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { liveBookManifest } from "./bookLiveEdition.js";
import type { DotBookOneManifest } from "./dotBookOne";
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
});
