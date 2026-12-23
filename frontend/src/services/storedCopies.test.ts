import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_WAIT_MS } from "./storedCopies";

const entry = { work_id: "awork_1", work_slug: "letter", address: "my-silence-and-yours", former_addresses: ["an-earlier-title"], title: "My Silence, and Yours", summary: null, kind: "essay", release_number: 2, released_at: "2026-12-23T20:39:37Z", withdrawn_at: null };
const gone = { ...entry, work_id: "awork_2", address: "gone", former_addresses: [], title: "Gone", withdrawn_at: "2026-12-24T00:00:00Z", withdrawal_reason: "Correction pending" };
const piece = { delivery: { address: entry.address, manifest: { title: entry.title, summary: null, release: { number: 2 }, revision: { content_hash: "h" }, claims: [], assets: [{ path: "calf.webp", src: "/stored/media/abc.webp", width: 1, height: 1, bytes: 1 }] } }, body: "We are trained to look away." };
const stored: Record<string, unknown> = { "/stored/writing.json": [entry, gone], "/stored/writing/awork_1-2.json": piece, "/stored/writing/awork_1-1.json": { ...piece, body: "The first version." } };

let service: (url: string, signal?: AbortSignal | null) => Promise<Response>;
const asked: string[] = [];
let writing: typeof import("./OrchestratorWritingService");
beforeEach(async () => {
  asked.length = 0;
  vi.stubGlobal("fetch", vi.fn(async (input: string, init?: RequestInit) => {
    asked.push(input);
    if (!input.startsWith("/stored/")) return service(input, init?.signal);
    return input in stored ? Response.json(stored[input]) : new Response("", { status: 404 });
  }));
  writing = await import("./OrchestratorWritingService");
});
afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe("reading when the service cannot answer", () => {
  it.each([
    ["is unreachable", async () => { throw new TypeError("Failed to fetch"); }],
    ["turns requests away", async () => Response.json({ error: "Rate limit exceeded" }, { status: 429 })],
    ["fails", async () => new Response("", { status: 503 })],
  ])("gives the stored piece, by any name it was shared under, when the service %s", async (_case, answer) => {
    service = answer;
    for (const name of ["my-silence-and-yours", "awork_1", "an-earlier-title"]) {
      const { delivery, body } = await writing.fetchWritingDelivery(name);
      expect(body).toBe("We are trained to look away.");
      expect(delivery.manifest?.assets?.[0].src).toBe("/stored/media/abc.webp");
    }
    expect((await writing.fetchWritingDelivery("awork_1", 1)).body).toBe("The first version.");
    expect((await writing.fetchReleasedWriting()).map(item => item.title)).toEqual(["My Silence, and Yours"]);
  });

  it("stops waiting for a service that does not answer", async () => {
    vi.useFakeTimers();
    service = (_url, signal) => new Promise((_resolve, reject) => { signal?.addEventListener("abort", () => reject(new DOMException("Aborted", "AbortError"))); });
    const reading = writing.fetchWritingDelivery("my-silence-and-yours");
    await vi.advanceTimersByTimeAsync(LIVE_WAIT_MS);
    expect((await reading).body).toBe("We are trained to look away.");
  });

  it("keeps a withdrawal a withdrawal", async () => {
    service = async () => { throw new TypeError("Failed to fetch"); };
    expect(await writing.fetchWritingDelivery("gone")).toEqual({ delivery: { withdrawn: true, title: "Gone", reason: "Correction pending" }, body: "" });
  });

  it("believes the service when it says there is no such piece, and leaves with the reader", async () => {
    service = async () => Response.json({ detail: "Not found." }, { status: 404 });
    await expect(writing.fetchWritingDelivery("my-silence-and-yours")).rejects.toThrow("Not found.");
    const leaving = new AbortController();
    service = async () => { leaving.abort(); throw new DOMException("Aborted", "AbortError"); };
    await expect(writing.fetchWritingDelivery("my-silence-and-yours", undefined, leaving.signal)).rejects.toThrow("Aborted");
    expect(asked.some(url => url.startsWith("/stored/"))).toBe(false);
  });

  it("reports the service's own failure when nothing is stored", async () => {
    service = async () => { throw new TypeError("Failed to fetch"); };
    await expect(writing.fetchWritingDelivery("never-published")).rejects.toThrow("Failed to fetch");
  });
});
