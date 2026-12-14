import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchEssayIndex } from "../../content/essays/essays";
import { fetchReleasedWriting } from "../../services/OrchestratorWritingService";
import { featuredWriting, fetchWritingIndex, type WritingEntry } from "./writingIndex";

vi.mock("../../content/essays/essays", async (original) => ({
  ...await original<typeof import("../../content/essays/essays")>(),
  fetchEssayIndex: vi.fn(),
}));
vi.mock("../../services/OrchestratorWritingService", async (original) => ({
  ...await original<typeof import("../../services/OrchestratorWritingService")>(),
  fetchReleasedWriting: vi.fn(),
}));
afterEach(() => { vi.mocked(fetchEssayIndex).mockReset(); vi.mocked(fetchReleasedWriting).mockReset(); });

const essay = (slug: string, published: string) => ({
  slug, title: `Essay ${slug}`, summary: "", published, updated: null, levels: [], concepts: [], words: 100, readingMinutes: 4,
});
const letter = (id: string, released: string, extra = {}) => ({
  work_id: id, work_slug: id, title: `Letter ${id}`, summary: "A letter.", kind: "essay", release_number: 1,
  released_at: released.includes("T") ? released : `${released}T12:00:00Z`, withdrawn_at: null,
  presentation: { format: "letter" as const, series: "The American Millennial Manifesto", cover: null, levels: [], concepts: [] }, ...extra,
});
const entry = (key: string, date: string) => ({ key, date }) as WritingEntry;

describe("fetchWritingIndex", () => {
  it("merges file essays and Studio releases by date, leaving withdrawn pieces out", async () => {
    vi.mocked(fetchEssayIndex).mockResolvedValue([essay("old", "2026-09-01")]);
    vi.mocked(fetchReleasedWriting).mockResolvedValue([letter("awork_new", "2026-12-09"), letter("awork_gone", "2026-12-10", { withdrawn_at: "2026-12-11T00:00:00Z" })]);
    const { entries, unavailable } = await fetchWritingIndex();
    expect(entries.map(item => item.key)).toEqual(["writing:awork_new", "essay:old"]);
    expect(entries[0]).toMatchObject({ href: "/writing/awork_new", format: "letter", label: "The American Millennial Manifesto", date: "2026-12-09" });
    expect(entries[1]).toMatchObject({ href: "/essays/old", format: "essay", label: "Essay", note: "4 min read" });
    expect(unavailable).toEqual([]);
  });

  it("orders pieces released on one day by their release time, whatever the catalog's order", async () => {
    vi.mocked(fetchEssayIndex).mockResolvedValue([essay("same-day", "2026-12-09")]);
    // The catalog lists releases oldest first.
    vi.mocked(fetchReleasedWriting).mockResolvedValue([letter("awork_morning", "2026-12-09T09:00:00Z"), letter("awork_evening", "2026-12-09T21:14:16Z")]);
    const { entries } = await fetchWritingIndex();
    expect(entries.map(item => item.key)).toEqual(["writing:awork_evening", "writing:awork_morning", "essay:same-day"]);
    expect(featuredWriting(entries, "")?.entry.key).toBe("writing:awork_evening");
  });

  it("names what it could not reach and keeps the rest", async () => {
    vi.mocked(fetchEssayIndex).mockResolvedValue([essay("old", "2026-09-01")]);
    vi.mocked(fetchReleasedWriting).mockRejectedValue(new Error("offline"));
    const { entries, unavailable } = await fetchWritingIndex();
    expect(entries.map(item => item.key)).toEqual(["essay:old"]);
    expect(unavailable).toEqual(["writing released from the Studio"]);
  });
});

describe("featuredWriting", () => {
  const entries = [entry("writing:new", "2026-12-09"), entry("essay:old", "2026-09-01")];
  it("features the newest piece when the author has chosen none", () => {
    expect(featuredWriting(entries, "")).toEqual({ entry: entries[0], pinned: false });
  });
  it("keeps the author's pick in place after newer pieces", () => {
    expect(featuredWriting(entries, "essay:old")).toEqual({ entry: entries[1], pinned: true });
  });
  it("falls back to the newest when the pick is no longer released", () => {
    expect(featuredWriting(entries, "writing:withdrawn")).toEqual({ entry: entries[0], pinned: false });
  });
  it("features nothing when there is nothing to read", () => {
    expect(featuredWriting([], "essay:old")).toBeNull();
  });
  it("calls nothing the newest while a source is unreachable, but keeps a pick that arrived", () => {
    expect(featuredWriting(entries, "", false)).toBeNull();
    expect(featuredWriting(entries, "writing:unreachable", false)).toBeNull();
    expect(featuredWriting(entries, "essay:old", false)).toEqual({ entry: entries[1], pinned: true });
  });
  it("skips managed book chapters in automatic latest mode while still honoring an explicit chapter pin", async () => {
    vi.mocked(fetchEssayIndex).mockResolvedValue([
      essay("amm-book-chapter-four-authorship-without-dominance", "2026-11-03"),
      essay("amm-ai-will-not-kill-you", "2026-09-20"),
    ]);
    vi.mocked(fetchReleasedWriting).mockResolvedValue([]);
    const { entries: catalog } = await fetchWritingIndex();
    expect(catalog[0].isChapter).toBe(true);
    expect(catalog[1].isChapter).toBe(false);
    // Automatic latest never calls Chapter Four the latest essay.
    expect(featuredWriting(catalog, "")).toMatchObject({
      entry: { key: "essay:amm-ai-will-not-kill-you" },
      pinned: false,
    });
    // An explicit Studio pin still works for any piece, including a chapter.
    expect(featuredWriting(catalog, "essay:amm-book-chapter-four-authorship-without-dominance")).toMatchObject({
      entry: { key: "essay:amm-book-chapter-four-authorship-without-dominance" },
      pinned: true,
    });
  });
});
