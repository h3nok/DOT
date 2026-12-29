import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import ContactPage from "./ContactPage";
import { PublicPageTestProvider } from "../../test/PublicPageTestProvider";
import { fetchContactStatus, sendContactMessage } from "../../services/OrchestratorContactService";

vi.mock("../../services/OrchestratorContactService", () => ({ fetchContactStatus: vi.fn(), sendContactMessage: vi.fn() }));
beforeEach(() => { vi.resetAllMocks(); vi.mocked(fetchContactStatus).mockResolvedValue({ available: true }); });
const open = (path = "/contact") => render(<MemoryRouter initialEntries={[path]}><ContactPage /></MemoryRouter>, { wrapper: PublicPageTestProvider });
async function fill() {
  // The form is laid out at once and enabled when the inbox reports it is open.
  await waitFor(() => expect(screen.getByRole("textbox", { name: "Name" })).toBeEnabled());
  fireEvent.change(screen.getByRole("textbox", { name: "Name" }), { target: { value: "Visitor" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Email address" }), { target: { value: "visitor@example.org" } });
  fireEvent.change(screen.getByRole("textbox", { name: "Message" }), { target: { value: "I'd like to build a useful digital product." } });
  fireEvent.click(screen.getByRole("checkbox"));
}

describe("ContactPage", () => {
  it("lays the form out while availability is checked, so nothing below it moves", async () => {
    let answer: (status: { available: boolean }) => void = () => {};
    vi.mocked(fetchContactStatus).mockReturnValue(new Promise(resolve => { answer = resolve; }));
    open();
    expect(screen.getByRole("status")).toHaveTextContent("Checking contact availability…");
    expect(screen.getByRole("textbox", { name: "Name" })).toBeDisabled();
    expect(screen.getByRole("button", { name: /Send message/ })).toBeDisabled();
    expect(screen.getByRole("complementary", { name: "Direct contact and next steps" })).toBeVisible();
    answer({ available: true });
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Name" })).toBeEnabled());
    expect(screen.queryByText("Checking contact availability…")).toBeNull();
  });

  it("opens the selected purpose and only asks project details for projects", async () => {
    open("/contact?purpose=writing");
    expect(await screen.findByRole("radio", { name: /Writing and research/ })).toBeChecked();
    expect(screen.queryByRole("textbox", { name: /Budget range/ })).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: /^Project/ }));
    expect(screen.getByRole("textbox", { name: /Budget range/ })).toBeVisible();
    expect(screen.getByRole("link", { name: "henok@sullix.com" })).toHaveAttribute("href", "mailto:henok@sullix.com");
  });
  it("keeps a failed message and reuses its reference, then clears only after receipt", async () => {
    vi.mocked(sendContactMessage).mockRejectedValueOnce(new Error("Please try again."))
      .mockResolvedValueOnce({ status: "received", reference: "inq_receipt" });
    open(); await fill();
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Please try again.");
    expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("I'd like to build a useful digital product.");
    const first = vi.mocked(sendContactMessage).mock.calls[0];
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    await waitFor(() => expect(screen.getByRole("heading", { name: "Message received." })).toHaveFocus());
    expect(vi.mocked(sendContactMessage).mock.calls[1][1]).toBe(first[1]);
    expect(screen.getByText("inq_receipt")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Send another message" }));
    expect(screen.getByRole("textbox", { name: "Message" })).toHaveValue("");
    expect(screen.getByRole("checkbox")).not.toBeChecked();
  });
  it("does not announce receipt when an acknowledgment is malformed", async () => {
    vi.mocked(sendContactMessage).mockResolvedValue({ status: "received", reference: "" });
    open(); await fill(); fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Receipt could not be confirmed");
    expect(screen.queryByRole("heading", { name: "Message received." })).toBeNull();
  });
  it("fails closed with direct email and recovers on explicit retry", async () => {
    vi.mocked(fetchContactStatus).mockRejectedValueOnce(new Error("down")).mockResolvedValueOnce({ available: true });
    open(); expect(await screen.findByText("The contact form could not be reached.")).toBeVisible();
    expect(screen.queryByRole("textbox")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try the form again" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Name" })).toBeVisible());
    expect(sendContactMessage).not.toHaveBeenCalled();
  });
  it("keeps self-service reader and account support links available alongside direct email", async () => {
    open();
    await waitFor(() => expect(screen.getByRole("textbox", { name: "Name" })).toBeEnabled());
    expect(screen.getByRole("link", { name: /Free membership, export & closure/ })).toHaveAttribute("href", "/amm/membership");
    expect(screen.getByRole("link", { name: /Email lists & subscription help/ })).toHaveAttribute("href", "/readers");
    expect(screen.getByRole("link", { name: /Privacy, data access & deletion/ })).toHaveAttribute("href", "/contact?purpose=privacy");
    expect(screen.getByRole("link", { name: /Terms & voluntary support refunds/ })).toHaveAttribute("href", "/terms");
  });
});
