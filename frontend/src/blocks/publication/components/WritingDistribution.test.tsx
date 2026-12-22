import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import * as writing from "../../../services/OrchestratorWritingService";
import * as distribution from "../../../services/OrchestratorDistributionService";
import { WritingDistribution } from "./WritingDistribution";
import { writingExport } from "./writingExport";

vi.mock("../../../services/OrchestratorWritingService", async (original) => ({ ...await original<typeof writing>(), fetchWritingDelivery: vi.fn() }));
vi.mock("../../../services/OrchestratorDistributionService", () => ({ fetchLinkedInConnection: vi.fn().mockResolvedValue({ configured: false, connected: false }), fetchDistributionCopies: vi.fn(), shareReleasedWritingOnLinkedIn: vi.fn(), recordDistributionCopy: vi.fn() }));

const source = { delivery: { manifest: { title: "Released title <unsafe>", summary: "Released summary", release: { number: 1 }, revision: { content_hash: "hash" }, claims: [{ statement: "Declared claim", epistemic_level: "Hypothesis", origin: "author_originated" }], sources: [{ external_uri: "https://example.org/source", locator: null, relation: "supports" }] } }, body: "Complete **released** body.\n\n[Local page](/blog)\n\n<script>alert('unsafe')</script>\n\n[Unsafe](javascript:alert)" };
beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(writing.fetchWritingDelivery).mockResolvedValue(source);
  vi.mocked(distribution.fetchDistributionCopies).mockResolvedValue([]);
});

describe("published writing distribution", () => {
  it("exports the full immutable text with safe formatting, claims, sources, and canonical link", () => {
    const exported = writingExport("work-1", 1, source);
    expect(exported.html).toContain("<strong>released</strong>");
    expect(exported.html).toContain("Released title &lt;unsafe&gt;");
    expect(exported.html).not.toContain("<script>");
    expect(exported.html).not.toContain("javascript:");
    expect(exported.html).toContain('href="https://dotheory.org/blog"');
    expect(exported.markdown).toContain(source.body);
    expect(exported.markdown).toContain("Declared claim");
    expect(exported.markdown).toContain("https://example.org/source");
    expect(exported.document).toContain('rel="canonical" href="https://dotheory.org/writing/work-1/releases/1/"');
    expect(() => writingExport("work-1", 2, source)).toThrow();
    expect(() => writingExport("work-1", 1, { ...source, delivery: { ...source.delivery, withdrawn: true } })).toThrow();
  });

  it("carries key lines in a form every place it is pasted into can show, and leaves addresses alone", () => {
    const body = "A ==key== line, beside [one](https://example.org/?q=ab==).\n\n==Held.==";
    const manifest = { ...source.delivery.manifest, claims: [{ statement: "Fear ==narrows== us.", epistemic_level: "Model", origin: "author_originated" }] };
    const exported = writingExport("work-1", 1, { body, delivery: { manifest } });
    expect(exported.markdown).toContain("A **key** line, beside [one](https://example.org/?q=ab==).\n\n> Held.");
    expect(exported.html).toContain('A <strong>key</strong> line, beside <a href="https://example.org/?q=ab==">one</a>.');
    expect(exported.html).toContain("<blockquote>");
    expect(exported.text).toContain("A key line, beside [one](https://example.org/?q=ab==).\n\nHeld.");
    for (const copy of [exported.markdown, exported.html, exported.text]) expect(copy).toContain("Fear narrows us.");
  });

  it("keeps a citation under its own claim in exported Markdown and HTML", () => {
    const manifest = { ...source.delivery.manifest, claims: [
      { claim_id: "a", statement: "Separate model", epistemic_level: "Model", origin: "author_originated" },
      { claim_id: "b", statement: "Literal [brackets] and * symbols", epistemic_level: "Observation", origin: "sourced" },
    ], sources: [
      { claim_id: "b", external_uri: "https://example.org/table", locator: "Table 2", relation: "cites" },
      { claim_id: null, external_uri: "https://example.org/general", locator: null, relation: "cites" },
    ] };
    const exported = writingExport("work-1", 1, { ...source, delivery: { manifest } });
    const doc = new DOMParser().parseFromString(exported.document, "text/html");
    const [model, observation] = doc.querySelectorAll("h2 + ul:first-of-type > li");
    expect(model.querySelector("a")).toBeNull();
    expect(observation.textContent).toContain("Literal [brackets] and * symbols");
    expect(observation.querySelector("ul a")?.getAttribute("href")).toBe("https://example.org/table");
    expect(observation.textContent).toContain("Table 2");
    expect(exported.markdown).toContain("\n  - <https://example.org/table> — Table 2");
    expect(exported.markdown).toContain("## Sources\n\n- <https://example.org/general>");
  });

  it("offers complete text and three publishing destinations even if private copy records fail", async () => {
    vi.mocked(distribution.fetchDistributionCopies).mockRejectedValue(new Error("Unavailable"));
    render(<WritingDistribution workId="work-1" number={1} />);
    expect(await screen.findByRole("button", { name: "Copy complete piece" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Substack" })).toBeInTheDocument();
    fireEvent.click(screen.getByText("Export and inspect the complete piece"));
    expect((screen.getByLabelText("Complete published text") as HTMLTextAreaElement).value).toContain("Complete **released** body.");
    fireEvent.click(screen.getByRole("button", { name: "Medium" }));
    expect(screen.getByRole("link", { name: "Open Medium editor" })).toHaveAttribute("href", "https://medium.com/p/import");
    expect(writing.fetchWritingDelivery).toHaveBeenCalledWith("work-1", 1, expect.any(AbortSignal));
  });

  it("requires checking an uncertain share and does not expose an automatic retry", async () => {
    render(<WritingDistribution workId="work-1" number={1} automaticResult={{ platform: "linkedin", status: "needs_review", external_url: null, error_code: "outcome_unknown" }} />);
    await screen.findByRole("button", { name: "Copy complete piece" });
    fireEvent.click(screen.getByRole("button", { name: "LinkedIn" }));
    expect(screen.getByText(/Check LinkedIn before sharing again/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Share released link on LinkedIn" })).not.toBeInTheDocument();
    expect(distribution.shareReleasedWritingOnLinkedIn).not.toHaveBeenCalled();
  });
});
