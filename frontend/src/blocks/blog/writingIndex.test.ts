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
  released_at: `${released}T12:00:00Z`, withdrawn_at: null,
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
});
