import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import * as writing from "../../../services/OrchestratorWritingService";
import { WritingSharing } from "./WritingSharing";

vi.mock("../../../services/OrchestratorWritingService", async (original) => ({
  ...await original<typeof writing>(), fetchWritingAddress: vi.fn(), chooseWritingAddress: vi.fn(), fetchWritingDelivery: vi.fn(),
}));

const manifest = { title: "My Silence, and Yours", summary: null as string | null, release: { number: 1 }, revision: { content_hash: "h" }, claims: [] };
const show = (slug = "made-in-the-system") => render(<MemoryRouter><WritingSharing workId="awork_1" slug={slug} version={1}>{(reference) => <p>Tools for {reference}</p>}</WritingSharing></MemoryRouter>);

beforeEach(() => {
  vi.mocked(writing.fetchWritingAddress).mockResolvedValue({ address: "my-silence-and-yours", former: [] });
  vi.mocked(writing.fetchWritingDelivery).mockResolvedValue({ delivery: { manifest }, body: "We are trained to look away." });
});
afterEach(() => vi.resetAllMocks());

it("shows the author what a shared link will show, and where its words came from", async () => {
  show();
  const preview = await screen.findByRole("figure");
  expect(within(preview).getByRole("img", { name: "Card with the title “My Silence, and Yours”" })).toHaveAttribute("src", expect.stringMatching(/\/works\/awork_1\/releases\/1\/card\.png$/));
  expect(within(preview).getByText("We are trained to look away.")).toBeInTheDocument();
  expect(screen.getByText(/There is no summary/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Read released version 1/ })).toHaveAttribute("href", "/writing/my-silence-and-yours");
  expect(screen.getByText("Tools for my-silence-and-yours")).toBeInTheDocument();
});

it("uses the piece's own summary and artwork when it has them", async () => {
  vi.mocked(writing.fetchWritingDelivery).mockResolvedValue({ delivery: { manifest: {
    ...manifest, summary: "The author's summary.", assets: [{ path: "calf.webp", src: "https://api.example/calf", width: 1672, height: 941 }],
    presentation: { ...writing.emptyPresentation(), cover: { path: "calf.webp", alt: "A calf asleep", caption: null } },
  } as never }, body: "The text." });
  show();
  expect(await screen.findByRole("img", { name: "A calf asleep" })).toHaveAttribute("src", "https://api.example/calf");
  expect(screen.getByText("The author's summary.")).toBeInTheDocument();
  expect(screen.queryByText(/There is no summary/)).toBeNull();
});

it("changes the address, says the earlier one still works, and reports one that is taken", async () => {
  vi.mocked(writing.chooseWritingAddress).mockRejectedValueOnce(new Error("Another piece already uses this address."))
    .mockResolvedValueOnce({ address: "an-open-letter", former: ["my-silence-and-yours"] });
  show();
  const field = await screen.findByLabelText("Address");
  const save = screen.getByRole("button", { name: "Use this address" });
  expect(save).toBeDisabled();
  fireEvent.change(field, { target: { value: "An Open Letter" } });
  expect(field).toHaveValue("an-open-letter");
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toHaveTextContent("Another piece already uses this address.");
  fireEvent.click(save);
  await waitFor(() => expect(writing.chooseWritingAddress).toHaveBeenLastCalledWith("awork_1", "an-open-letter"));
  expect(await screen.findByText(/Earlier addresses still open it: my-silence-and-yours/)).toBeInTheDocument();
  expect(screen.getByText("Tools for an-open-letter")).toBeInTheDocument();
});

it("keeps a book chapter at the address it was first printed at", async () => {
  show("amm-book-chapter-one-the-leech");
  expect(await screen.findByRole("link", { name: /Read released version/ })).toHaveAttribute("href", "/essays/amm-book-chapter-one-the-leech");
  await screen.findByRole("figure");
  expect(screen.queryByLabelText("Address")).toBeNull();
});

it("still offers the piece when the service has no addresses", async () => {
  vi.mocked(writing.fetchWritingAddress).mockRejectedValue(new Error("404"));
  show();
  expect(await screen.findByRole("figure")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: /Read released version/ })).toHaveAttribute("href", "/writing/awork_1");
  expect(screen.queryByLabelText("Address")).toBeNull();
});
