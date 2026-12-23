import { act, renderHook } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AMM from "../../content/amm.json";
import { FEATURED_WRITING_KEYS, type WritingEntry, type WritingIndex } from "./writingIndex";
import { useFeaturedWriting } from "./useFeaturedWriting";

const fetchWritingIndex = vi.fn<(signal?: AbortSignal) => Promise<WritingIndex>>();
let picks: Record<string, string> = {};

vi.mock("./writingIndex", async (original) => ({
  ...(await original<typeof import("./writingIndex")>()),
  fetchWritingIndex: (signal?: AbortSignal) => fetchWritingIndex(signal),
}));
vi.mock("../../content/editable", () => ({
  useSiteContent: () => ({ resolve: (key: string, released: string) => picks[key] || released }),
}));

const entry = (key: string, date: string): WritingEntry => ({
  key, title: key, summary: "", date, href: `/${key}`, note: null, label: "Letter", format: "letter",
});

describe("useFeaturedWriting", () => {
  beforeEach(() => {
    fetchWritingIndex.mockReset();
    picks = {};
    window.localStorage.clear();
  });

  it("is loading until the index arrives, then features the newest piece", async () => {
    let resolve!: (index: WritingIndex) => void;
    fetchWritingIndex.mockReturnValue(new Promise(done => { resolve = done; }));
    const { result } = renderHook(() => useFeaturedWriting("home"));
    expect(result.current).toEqual({ status: "loading" });
    await act(async () => resolve({ entries: [entry("new", "2026-12-09"), entry("old", "2026-11-01")], unavailable: [] }));
    expect(result.current).toMatchObject({ status: "ready", pinned: false, entry: { key: "new" } });
  });

  it("features the author's pick, and reports none when there is nothing to show", async () => {
    picks[FEATURED_WRITING_KEYS.home] = "old";
    fetchWritingIndex.mockResolvedValue({ entries: [entry("new", "2026-12-09"), entry("old", "2026-11-01")], unavailable: [] });
    const picked = renderHook(() => useFeaturedWriting("home"));
    await act(async () => {});
    expect(picked.result.current).toMatchObject({ status: "ready", pinned: true, entry: { key: "old" } });

    fetchWritingIndex.mockResolvedValue({ entries: [], unavailable: ["essays", "writing released from the Studio"] });
    const empty = renderHook(() => useFeaturedWriting("home"));
    await act(async () => {});
    expect(empty.result.current).toEqual({ status: "none" });
  });

  it("calls nothing the latest while the Studio catalog is unreachable", async () => {
    fetchWritingIndex.mockResolvedValue({ entries: [entry("essay-only", "2026-11-01")], unavailable: ["writing released from the Studio"] });
    const partial = renderHook(() => useFeaturedWriting("home"));
    await act(async () => {});
    expect(partial.result.current).toEqual({ status: "none" });
  });

  it("uses a distinct AMM choice, and leaves a piece of another series to that series", async () => {
    const newest = { ...entry("new", "2026-12-11"), label: "Another series" };
    const amm = { ...entry("amm", "2026-12-10"), label: AMM.series };
    const earlier = { ...entry("earlier", "2026-12-09"), label: AMM.series };
    fetchWritingIndex.mockResolvedValue({ entries: [newest, amm, earlier], unavailable: [] });
    picks[FEATURED_WRITING_KEYS.amm] = earlier.key;
    const home = renderHook(() => useFeaturedWriting("home"));
    const manifesto = renderHook(() => useFeaturedWriting("amm"));
    await act(async () => {});
    expect(home.result.current).toMatchObject({ status: "ready", pinned: false, entry: newest });
    expect(manifesto.result.current).toMatchObject({ status: "ready", pinned: true, entry: earlier });

    picks[FEATURED_WRITING_KEYS.amm] = newest.key;
    manifesto.rerender();
    expect(manifesto.result.current).toMatchObject({ status: "ready", pinned: false, entry: amm });
  });

  it("leads AMM with a new piece that names no series, whatever a reader once dismissed there", async () => {
    const letter = entry("letter", "2026-12-23");
    fetchWritingIndex.mockResolvedValue({ entries: [letter, { ...entry("amm", "2026-12-10"), label: AMM.series }], unavailable: [] });
    window.localStorage.setItem(`${FEATURED_WRITING_KEYS.amm}.dismissed`, "letter:2026-12-23");
    const manifesto = renderHook(() => useFeaturedWriting("amm"));
    await act(async () => {});
    expect(manifesto.result.current).toMatchObject({ status: "ready", pinned: false, entry: letter });
  });

  it("remembers dismissal for one page and shows a new release of the same work", async () => {
    const first = { ...entry("writing:letter", "2026-12-10"), label: AMM.series, releasedAt: "2026-12-10T18:00:00Z" };
    fetchWritingIndex.mockResolvedValue({ entries: [first], unavailable: [] });
    const home = renderHook(() => useFeaturedWriting("home"));
    const manifesto = renderHook(() => useFeaturedWriting("amm"));
    await act(async () => {});
    act(() => {
      if (home.result.current.status === "ready") home.result.current.dismiss();
    });
    expect(home.result.current).toEqual({ status: "none" });
    expect(manifesto.result.current).toMatchObject({ status: "ready", entry: first });
    home.unmount();

    const reopened = renderHook(() => useFeaturedWriting("home"));
    await act(async () => {});
    expect(reopened.result.current).toEqual({ status: "none" });

    const later = { ...first, releasedAt: "2026-12-10T19:00:00Z" };
    fetchWritingIndex.mockResolvedValue({ entries: [later], unavailable: [] });
    const updated = renderHook(() => useFeaturedWriting("home"));
    await act(async () => {});
    expect(updated.result.current).toMatchObject({ status: "ready", entry: later });
  });
});
