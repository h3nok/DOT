import { beforeEach, describe, expect, it } from "vitest";

import {
  clearDraftRecovery,
  hasRecoverableDiff,
  latestUnsavedPiece,
  newPieceKey,
  readDraftRecovery,
  writeDraftRecovery,
} from "./localDraftRecovery";

describe("local draft recovery", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("keeps every piece that was never saved, and offers the latest other than the one being written", () => {
    const [first, second, current] = [newPieceKey(), newPieceKey(), newPieceKey()];
    const claims = [{ statement: "A claim", level: "Model" as const, origin: "author_originated" as const, source: "" }];
    writeDraftRecovery("writing:unsaved", { title: "From the earlier editor", body: "Old words." });
    writeDraftRecovery("section:one", { title: "A book section", body: "Not a new piece." });
    writeDraftRecovery(first, { title: "First", body: "First words." });
    writeDraftRecovery(second, { title: "Second", body: "Second words.", claims });
    writeDraftRecovery(current, { title: "Now", body: "Being written." });
    for (const [key, savedAt] of [["writing:unsaved", 1], [first, 2], [second, 3], [current, 4]] as const) {
      const name = `dot:studio:draft-recovery:v1:${key}`;
      window.localStorage.setItem(name, JSON.stringify({ ...JSON.parse(window.localStorage.getItem(name)!), savedAt: new Date(savedAt * 1000).toISOString() }));
    }
    const offered = () => latestUnsavedPiece(current);
    expect(offered()).toMatchObject({ key: second, title: "Second", claims });
    clearDraftRecovery(second);
    expect(offered()?.title).toBe("First");
    clearDraftRecovery(first);
    expect(offered()?.title).toBe("From the earlier editor");
    clearDraftRecovery("writing:unsaved");
    expect(offered()).toBeNull();
  });

  it("writes, reads, and detects differences against the current draft", () => {
    writeDraftRecovery("writing:work:1", {
      title: "A Knock on Your Door",
      summary: "Bridge letter.",
      body: "Draft body in progress.",
      baseRevisionId: "rev-1",
    });

    const loaded = readDraftRecovery("writing:work:1");
    expect(loaded).not.toBeNull();
    expect(loaded?.body).toBe("Draft body in progress.");
    expect(loaded?.baseRevisionId).toBe("rev-1");

    expect(
      hasRecoverableDiff(loaded, {
        title: "A Knock on Your Door",
        summary: "Bridge letter.",
        body: "Saved server body.",
      }),
    ).toBe(true);

    expect(
      hasRecoverableDiff(loaded, {
        title: "A Knock on Your Door",
        summary: "Bridge letter.",
        body: "Draft body in progress.",
      }),
    ).toBe(false);

    clearDraftRecovery("writing:work:1");
    expect(readDraftRecovery("writing:work:1")).toBeNull();
  });

  it("evicts oldest recovery snapshots beyond the 10-entry bound", () => {
    for (let i = 0; i < 12; i += 1) {
      writeDraftRecovery(`section:${i}`, {
        title: `Section ${i}`,
        body: `Body ${i}`,
      });
    }
    const keys = [];
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k?.startsWith("dot:studio:draft-recovery:v1:")) keys.push(k);
    }
    expect(keys.length).toBeLessThanOrEqual(10);
  });
});
