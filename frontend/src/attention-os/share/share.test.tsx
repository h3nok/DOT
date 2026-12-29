import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { Piece } from "../piece";
import { passageHash } from "./passage";

const URL_ = "https://dotheory.org/writing/a-letter/";
const writeText = vi.fn<(text: string) => Promise<void>>();

function show({ at = "/writing/a-letter", address = URL_ as string | null } = {}) {
  return render(<MemoryRouter initialEntries={[at]}>
    <Piece kicker="Letter" title="A letter" author={{ name: "The Author", to: "/about" }} facts={["December 23, 2026", null, false, "4 min read"]} end="End of letter" address={address ?? undefined}
      text={<><p>We are trained to look away from one another.</p><p>Nobody taught us how to look back.</p></>} />
  </MemoryRouter>);
}
function select(text: string) {
  const node = screen.getByText(text).firstChild!;
  const range = document.createRange();
  range.selectNodeContents(node);
  const selection = window.getSelection()!;
  selection.removeAllRanges();
  selection.addRange(range);
  fireEvent(document, new Event("selectionchange"));
}

beforeEach(() => {
  writeText.mockReset().mockResolvedValue();
  Object.defineProperty(navigator, "clipboard", { configurable: true, value: { writeText } });
  vi.spyOn(window, "scrollTo").mockImplementation(() => {});
});
afterEach(() => { vi.restoreAllMocks(); window.getSelection()?.removeAllRanges(); Reflect.deleteProperty(navigator, "share"); });

describe("sharing a piece", () => {
  it("offers the address and plain links from the byline and from the end, and counts nothing", async () => {
    show();
    expect(screen.getByText("December 23, 2026 · 4 min read")).toBeInTheDocument();
    const triggers = screen.getAllByRole("button", { name: "Share: A letter" });
    expect(triggers).toHaveLength(2);
    fireEvent.click(triggers[0]);
    const panel = await screen.findByRole("dialog", { name: "Share this piece" });
    fireEvent.click(within(panel).getByRole("button", { name: "Copy link" }));
    expect(await within(panel).findByRole("button", { name: "Link copied" })).toBeInTheDocument();
    expect(writeText).toHaveBeenCalledWith(URL_);
    const hrefs = within(panel).getAllByRole("link").map((link) => link.getAttribute("href")!);
    expect(hrefs).toHaveLength(5);
    // Each link carries this address and nothing that could follow the reader (L9).
    for (const href of hrefs) {
      expect(decodeURIComponent(href.replaceAll("+", " "))).toContain(URL_);
      expect(href).not.toMatch(/utm_|fbclid|ref=/);
    }
    expect(panel.textContent).not.toMatch(/\d/);
  });

  it("opens the phone's own share sheet instead of the panel", async () => {
    const share = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "share", { configurable: true, value: share });
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({ matches: query.includes("coarse"), media: query, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {}, dispatchEvent: () => false, onchange: null }));
    show();
    fireEvent.click(screen.getAllByRole("button", { name: "Share: A letter" })[0]);
    await waitFor(() => expect(share).toHaveBeenCalledWith({ title: "A letter", url: URL_ }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("offers no sharing for a piece without a public address", async () => {
    show({ address: null });
    expect(screen.queryByRole("button", { name: /Share/ })).toBeNull();
    select("Nobody taught us how to look back.");
    await new Promise((done) => setTimeout(done, 300));
    expect(screen.queryByRole("group", { name: "Share the selected passage" })).toBeNull();
  });
});

describe("sharing a passage", () => {
  it("copies a link to the selected words, or the words with their source", async () => {
    show();
    select("Nobody taught us how to look back.");
    const offer = await screen.findByRole("group", { name: "Share the selected passage" });
    fireEvent.click(within(offer).getByRole("button", { name: "Copy link" }));
    await waitFor(() => expect(writeText).toHaveBeenCalledWith(URL_ + passageHash("Nobody taught us how to look back.")));
    fireEvent.click(within(offer).getByRole("button", { name: "Copy quote" }));
    await waitFor(() => expect(writeText.mock.lastCall?.[0]).toContain("“Nobody taught us how to look back.”\n\n— The Author, A letter\n"));
    expect(within(offer).getByRole("button", { name: "Quote card" })).toBeInTheDocument();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("group", { name: "Share the selected passage" })).toBeNull();
  });

  it("opens such a link at the passage, and says so when the words have changed", async () => {
    const { unmount } = show({ at: `/writing/a-letter${passageHash("Nobody taught us how to look back.")}` });
    await waitFor(() => expect(screen.getByText("Nobody taught us how to look back.")).toHaveFocus());
    expect(screen.queryByText(/has since changed/)).toBeNull();
    unmount();
    show({ at: `/writing/a-letter${passageHash("These words were taken out of the letter.")}` });
    expect(await screen.findByText(/has since changed/)).toBeInTheDocument();
  });
});
