import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HelmetProvider } from "react-helmet-async";
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import NativeWritingPage from "./NativeWritingPage";
import { PublicPageTestProvider } from "../../test/PublicPageTestProvider";
import { fetchWritingDelivery } from "../../services/OrchestratorWritingService";

vi.mock("../../services/OrchestratorWritingService", async (original) => ({ ...await original<typeof import("../../services/OrchestratorWritingService")>(), fetchWritingDelivery: vi.fn() }));
afterEach(() => vi.resetAllMocks());
const open = () => render(<HelmetProvider><MemoryRouter initialEntries={["/writing/work-1/releases/2"]}><Routes><Route path="/writing/:workId/releases/:releaseNumber" element={<NativeWritingPage />} /></Routes></MemoryRouter></HelmetProvider>, { wrapper: PublicPageTestProvider });

const Where = () => { const { pathname, hash } = useLocation(); return <output aria-label="address">{pathname + hash}</output>; };
const openAt = (address: string) => render(<HelmetProvider><MemoryRouter initialEntries={[address]}><Routes><Route path="/writing/:workId" element={<><NativeWritingPage /><Where /></>} /></Routes></MemoryRouter></HelmetProvider>, { wrapper: PublicPageTestProvider });
const letter = (address?: string) => ({ delivery: { address, released_at: "2026-12-23T20:39:37Z", manifest: { title: "My Silence, and Yours", summary: null, release: { number: 1 }, revision: { content_hash: "hash" }, claims: [], presentation: { format: "letter" as const, series: "", cover: null, levels: [], concepts: [] } } }, body: "We are trained to look away." });

describe("NativeWritingPage", () => {
  it("shows the readable address when an id opened the page, keeps the passage, and loads the piece once", async () => {
    vi.mocked(fetchWritingDelivery).mockResolvedValue(letter("my-silence-and-yours"));
    openAt("/writing/awork_1#section-two");
    expect(await screen.findByRole("heading", { level: 1, name: "My Silence, and Yours" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("address")).toHaveTextContent("/writing/my-silence-and-yours#section-two"));
    expect(fetchWritingDelivery).toHaveBeenCalledOnce();
    expect(screen.getByText("December 23, 2026")).toBeInTheDocument();
    expect(screen.queryByText(/Version/)).toBeNull();
    expect(screen.getByText("End of letter")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Share: My Silence, and Yours" })[0]);
    expect(await screen.findByText("dotheory.org/writing/my-silence-and-yours")).toBeInTheDocument();
  });

  it("goes from one piece straight to another without being sent back", async () => {
    vi.mocked(fetchWritingDelivery).mockImplementation(async (reference) => {
      const result = letter(reference === "awork_2" ? "the-second-letter" : "my-silence-and-yours");
      if (reference === "awork_2") result.delivery.manifest.title = "The second letter";
      return result;
    });
    let go!: ReturnType<typeof useNavigate>;
    const Go = () => { go = useNavigate(); return null; };
    render(<HelmetProvider><MemoryRouter initialEntries={["/writing/awork_1"]}><Routes><Route path="/writing/:workId" element={<><NativeWritingPage /><Where /><Go /></>} /></Routes></MemoryRouter></HelmetProvider>, { wrapper: PublicPageTestProvider });
    await waitFor(() => expect(screen.getByLabelText("address")).toHaveTextContent("/writing/my-silence-and-yours"));
    act(() => go("/writing/awork_2"));
    expect(await screen.findByRole("heading", { level: 1, name: "The second letter" })).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText("address")).toHaveTextContent("/writing/the-second-letter"));
    act(() => go(-1));
    expect(await screen.findByRole("heading", { level: 1, name: "My Silence, and Yours" })).toBeInTheDocument();
    expect(fetchWritingDelivery).toHaveBeenCalledTimes(3);
  });

  it("still reads and shares a piece from a service that has no readable addresses", async () => {
    vi.mocked(fetchWritingDelivery).mockResolvedValue(letter());
    openAt("/writing/awork_1");
    expect(await screen.findByRole("heading", { level: 1, name: "My Silence, and Yours" })).toBeInTheDocument();
    expect(screen.getByLabelText("address")).toHaveTextContent("/writing/awork_1");
    fireEvent.click(screen.getAllByRole("button", { name: "Share: My Silence, and Yours" })[1]);
    expect(await screen.findByText("dotheory.org/writing/awork_1")).toBeInTheDocument();
  });

  it("reads the complete owned text, source ledger and exact release", async () => {
    vi.mocked(fetchWritingDelivery).mockResolvedValue({ delivery: { manifest: { title: "Released analysis", summary: "A summary", release: { number: 2 }, revision: { content_hash: "hash" }, claims: [{ statement: "A declared claim", epistemic_level: "Model", origin: "sourced" }], sources: [{ external_uri: "https://example.org/source", locator: "Section 1", relation: "cites" }] } }, body: "The complete author-supplied text." });
    open();
    expect(await screen.findByRole("heading", { name: "Released analysis" })).toBeInTheDocument();
    expect(screen.getByText("The complete author-supplied text.")).toBeInTheDocument();
    const generalSources = screen.getByRole("region", { name: "Sources" });
    expect(within(generalSources).getByRole("link", { name: "https://example.org/source" })).toBeInTheDocument();
    expect(within(generalSources).getByText("Section 1")).toBeInTheDocument();
    expect(fetchWritingDelivery).toHaveBeenCalledWith("work-1", 2, expect.any(AbortSignal));
    expect(screen.getByText("Version 2", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("End of essay")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "All writing" })).toHaveAttribute("href", "/blog");
    fireEvent.click(screen.getByRole("button", { name: "Open menu" }));
    expect(within(screen.getByRole("navigation", { name: "Primary" })).getByRole("link", { name: "Writing" })).toHaveAttribute("aria-current", "page");
    fireEvent.click(screen.getByRole("button", { name: "Close menu" }));
  });

  it("keeps the withdrawal record without rendering the withdrawn body", async () => {
    vi.mocked(fetchWritingDelivery).mockResolvedValue({ delivery: { withdrawn: true, title: "Withdrawn analysis", reason: "Correction pending" }, body: "" });
    open();
    expect(await screen.findByText("This release has been withdrawn.")).toBeInTheDocument();
    expect(screen.getByText("Correction pending")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Share/ })).toBeNull();
  });

  it("recovers a shared link after a network failure without exposing backend errors", async () => {
    vi.mocked(fetchWritingDelivery).mockRejectedValueOnce(new Error('{"detail":"Internal server error"}'))
      .mockResolvedValueOnce({ delivery: { manifest: { title: "Recovered letter", summary: null, release: { number: 2 }, revision: { content_hash: "hash" }, claims: [] } }, body: "The letter." });
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("This piece could not be loaded. Please try again.");
    expect(screen.queryByText(/Internal server error/)).toBeNull();
    expect(screen.getByRole("link", { name: "All writing" })).toHaveAttribute("href", "/blog");
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("heading", { name: "Recovered letter" })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("gives an unknown address a way back without offering a futile retry", async () => {
    vi.mocked(fetchWritingDelivery).mockRejectedValueOnce(new Error("404 Not Found"));
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("There is no published piece at this address.");
    expect(screen.queryByRole("button", { name: "Try again" })).toBeNull();
    expect(screen.getByRole("link", { name: "All writing" })).toHaveAttribute("href", "/blog");
  });
});
