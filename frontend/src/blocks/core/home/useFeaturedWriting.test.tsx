import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { WritingEntry, WritingIndex } from "../../blog/writingIndex";
import { useFeaturedWriting } from "./useFeaturedWriting";

const fetchWritingIndex = vi.fn<(signal?: AbortSignal) => Promise<WritingIndex>>();
let pick = "";

vi.mock("../../blog/writingIndex", async (original) => ({
  ...(await original<typeof import("../../blog/writingIndex")>()),
  fetchWritingIndex: (signal?: AbortSignal) => fetchWritingIndex(signal),
}));
vi.mock("../../../content/editable", () => ({
  useSiteContent: () => ({ resolve: (_key: string, released: string) => pick || released }),
}));

const entry = (key: string, date: string): WritingEntry => ({
  key, title: key, summary: "", date, href: `/${key}`, note: null, label: "Letter", format: "letter",
});

describe("useFeaturedWriting", () => {
  beforeEach(() => {
    fetchWritingIndex.mockReset();
    pick = "";
  });

  it("is loading until the index arrives, then features the newest piece", async () => {
    let resolve!: (index: WritingIndex) => void;
    fetchWritingIndex.mockReturnValue(new Promise(done => { resolve = done; }));
    const { result } = renderHook(() => useFeaturedWriting());
    expect(result.current).toEqual({ status: "loading" });
    await act(async () => resolve({ entries: [entry("new", "2026-12-09"), entry("old", "2026-11-01")], unavailable: [] }));
    expect(result.current).toMatchObject({ status: "ready", pinned: false, entry: { key: "new" } });
  });

  it("features the author's pick, and reports none when there is nothing to show", async () => {
    pick = "old";
    fetchWritingIndex.mockResolvedValue({ entries: [entry("new", "2026-12-09"), entry("old", "2026-11-01")], unavailable: [] });
    const picked = renderHook(() => useFeaturedWriting());
    await act(async () => {});
    expect(picked.result.current).toMatchObject({ status: "ready", pinned: true, entry: { key: "old" } });

    fetchWritingIndex.mockResolvedValue({ entries: [], unavailable: ["essays", "writing released from the Studio"] });
    const empty = renderHook(() => useFeaturedWriting());
    await act(async () => {});
    expect(empty.result.current).toEqual({ status: "none" });
  });

  it("calls nothing the latest while the Studio catalog is unreachable", async () => {
    fetchWritingIndex.mockResolvedValue({ entries: [entry("essay-only", "2026-11-01")], unavailable: ["writing released from the Studio"] });
    const partial = renderHook(() => useFeaturedWriting());
    await act(async () => {});
    expect(partial.result.current).toEqual({ status: "none" });
  });
});
