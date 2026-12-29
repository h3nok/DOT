import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import WritingStudioPage from "./WritingStudioPage";
import { PublicPageTestProvider } from "../../test/PublicPageTestProvider";
import * as writing from "../../services/OrchestratorWritingService";
import * as distribution from "../../services/OrchestratorDistributionService";
import * as adoption from "./writing/importPublishedEssay";
import { RequestError } from "../../services/storedCopies";
vi.mock("./writing/importPublishedEssay", async original => ({ ...await original<typeof adoption>(), importPublishedEssay: vi.fn() }));
vi.mock("./components/MarkdownManuscriptEditor", () => ({ MarkdownManuscriptEditor: ({ value, onChange, ariaLabel }: { value: string; onChange: (value: string) => void; ariaLabel: string }) => <textarea aria-label={ariaLabel} value={value} onChange={event => onChange(event.target.value)} /> }));
vi.mock("../../services/OrchestratorDistributionService", () => ({ fetchLinkedInConnection: vi.fn(), fetchDistributionCopies: vi.fn(), shareReleasedWritingOnLinkedIn: vi.fn() }));
vi.mock("../../services/OrchestratorWritingService", async original => ({ ...await original<typeof writing>(), fetchWritingWorkspace: vi.fn(), fetchWritingWorks: vi.fn(), createWritingWork: vi.fn(), fetchWritingDraft: vi.fn(), saveWritingSnapshot: vi.fn(), releaseSavedWriting: vi.fn(), fetchWritingReleases: vi.fn(), withdrawWritingRelease: vi.fn(), fetchWritingDelivery: vi.fn(), fetchWritingAddress: vi.fn() }));
beforeEach(() => {
  vi.mocked(writing.fetchWritingWorkspace).mockResolvedValue({ id: "space-1", slug: "dot-academy", title: "DOT Academy" });
  vi.mocked(writing.fetchWritingWorks).mockResolvedValue([]);
  vi.mocked(writing.createWritingWork).mockResolvedValue({ id: "work-1", kind: "essay", canonical_slug: "my-analysis", lifecycle_state: "draft" });
  vi.mocked(writing.saveWritingSnapshot).mockResolvedValue({ id: "revision-1", title: "My analysis", summary: null, revision_number: 1 });
  vi.mocked(writing.releaseSavedWriting).mockResolvedValue({ id: "rel-1", release_number: 1, release_status: "released" });
  vi.mocked(writing.fetchWritingReleases).mockResolvedValue([]);
  vi.mocked(writing.withdrawWritingRelease).mockResolvedValue({ id: "rel-1", release_number: 1, release_status: "withdrawn" });
  vi.mocked(writing.fetchWritingDelivery).mockResolvedValue({ delivery: { manifest: { title: "My analysis", summary: null, release: { number: 1 }, revision: { content_hash: "hash" }, claims: [] } }, body: "Supplied manuscript." });
  vi.mocked(writing.fetchWritingAddress).mockResolvedValue({ address: "my-analysis", former: [] });
  vi.mocked(distribution.fetchLinkedInConnection).mockResolvedValue({ configured: true, connected: true, display_name: "Test author", expires_at: null });
  vi.mocked(distribution.fetchDistributionCopies).mockResolvedValue([]);
});
afterEach(() => { cleanup(); window.localStorage.clear(); vi.resetAllMocks(); });
async function write() {
  render(<MemoryRouter><WritingStudioPage /></MemoryRouter>, { wrapper: PublicPageTestProvider });
  fireEvent.click(await screen.findByRole("button", { name: "Write a blank draft" }));
  fireEvent.change(screen.getByLabelText("Title"), { target: { value: "My analysis" } });
  fireEvent.change(screen.getByLabelText("Manuscript"), { target: { value: "Supplied manuscript." } });
}
function declare() {
  fireEvent.change(screen.getByLabelText("Statement"), { target: { value: "Supplied claim." } });
  fireEvent.change(screen.getByLabelText("Claim level"), { target: { value: "Hypothesis" } });
}
async function save() { fireEvent.click(screen.getByRole("button", { name: "Save private revision" })); await screen.findByText("Revision 1 saved privately. Text, settings, images and claim notes are together."); }
function review() { fireEvent.click(screen.getByRole("button", { name: "3. Preview" })); fireEvent.click(screen.getByRole("button", { name: "4. Publish" })); }
describe("the publishing desk", () => {
  it("opens a direct edit link at the latest private revision without publishing", async () => {
    vi.mocked(writing.fetchWritingWorks).mockResolvedValue([{ id: "selected-work", kind: "essay", canonical_slug: "my-amm-letter", lifecycle_state: "released" }]);
    vi.mocked(writing.fetchWritingDraft).mockResolvedValue({ title: "My next revision", summary: "", body: "Unpublished changes.", revisionId: "latest", revisionNumber: 4 });
    render(<MemoryRouter initialEntries={["/studio/writing?work=selected-work"]}><WritingStudioPage /></MemoryRouter>, { wrapper: PublicPageTestProvider });
    await screen.findByDisplayValue("Unpublished changes.");
    expect(writing.fetchWritingDraft).toHaveBeenCalledWith("selected-work");
    expect(writing.releaseSavedWriting).not.toHaveBeenCalled();
    expect(adoption.importPublishedEssay).not.toHaveBeenCalled();
  });
  it("does not fetch an arbitrary work outside the authenticated workspace", async () => {
    render(<MemoryRouter initialEntries={["/studio/writing?work=foreign-work"]}><WritingStudioPage /></MemoryRouter>, { wrapper: PublicPageTestProvider });
    expect(await screen.findByRole("alert")).toHaveTextContent("not available in your writing workspace");
    expect(writing.fetchWritingDraft).not.toHaveBeenCalled();
  });
  it("opens an existing AMM manuscript privately and preserves its identifier on save", async () => {
    vi.mocked(adoption.importPublishedEssay).mockResolvedValue({ title: "Source manuscript", summary: "Original summary", body: "Exact author text.", presentation: { ...writing.emptyPresentation(), series: "The American Millennial Manifesto" }, assets: [] });
    render(<MemoryRouter initialEntries={["/studio/writing?series=amm&source=amm-chapter-three-the-host-and-the-infection"]}><WritingStudioPage /></MemoryRouter>, { wrapper: PublicPageTestProvider });
    await screen.findByDisplayValue("Exact author text.");
    expect(writing.createWritingWork).not.toHaveBeenCalled();
    expect(writing.releaseSavedWriting).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Save private revision" }));
    await screen.findByText("Revision 1 saved privately. Text, settings, images and claim notes are together.");
    expect(writing.createWritingWork).toHaveBeenCalledWith("space-1", "amm-chapter-three-the-host-and-the-infection");
    expect(writing.releaseSavedWriting).not.toHaveBeenCalled();
  });
  it("reopens saved edits instead of importing a second copy of the source", async () => {
    vi.mocked(writing.fetchWritingWorks).mockResolvedValue([{ id: "managed", kind: "essay", canonical_slug: "amm-chapter-three-the-host-and-the-infection", lifecycle_state: "released" }]);
    vi.mocked(writing.fetchWritingDraft).mockResolvedValue({ title: "Saved revision", summary: "", body: "My saved changes.", revisionId: "r2", revisionNumber: 2 });
    render(<MemoryRouter initialEntries={["/studio/writing?series=amm&source=amm-chapter-three-the-host-and-the-infection"]}><WritingStudioPage /></MemoryRouter>, { wrapper: PublicPageTestProvider });
    await screen.findByDisplayValue("My saved changes.");
    expect(adoption.importPublishedEssay).not.toHaveBeenCalled();
    expect(writing.createWritingWork).not.toHaveBeenCalled();
  });
  it("imports revised text into an adopted chapter before its first save and keeps its address, artwork and claims", async () => {
    const slug = "amm-chapter-three-the-host-and-the-infection";
    const draft = {
      title: "Fixture chapter", summary: "Chapter summary", body: "Original passage.",
      presentation: { ...writing.emptyPresentation(), series: "The American Millennial Manifesto", cover: { path: "figure.png", alt: "Chapter artwork", caption: "" } },
      assets: [{ path: "figure.png", src: "/fixture.png", width: 10, height: 10, bytes: 40 }],
    };
    vi.mocked(adoption.importPublishedEssay).mockResolvedValue(draft);
    render(<MemoryRouter initialEntries={[`/studio/writing?series=amm&source=${slug}`]}><WritingStudioPage /></MemoryRouter>, { wrapper: PublicPageTestProvider });
    await screen.findByDisplayValue("Original passage.");
    declare();
    fireEvent.click(screen.getByRole("button", { name: "1. Import" }));
    const choose = () => fireEvent.change(screen.getByLabelText("Import manuscript"), { target: { files: [new File(["New passage."], "different-name.md")] } });
    choose();
    fireEvent.click(await screen.findByRole("button", { name: "Keep editing" }));
    fireEvent.click(screen.getByRole("button", { name: "Return to editor" }));
    expect(screen.getByLabelText("Manuscript")).toHaveValue("Original passage.");
    fireEvent.click(screen.getByRole("button", { name: "1. Import" }));
    choose();
    fireEvent.click(await screen.findByRole("button", { name: "Discard and continue" }));
    await screen.findByDisplayValue("New passage.");
    await save();
    expect(writing.createWritingWork).toHaveBeenCalledWith("space-1", slug);
    expect(vi.mocked(writing.saveWritingSnapshot).mock.calls[0][1]).toMatchObject({ ...draft, body: "New passage." });
    expect(vi.mocked(writing.saveWritingSnapshot).mock.calls[0][2]).toMatchObject([{ statement: "Supplied claim.", level: "Hypothesis" }]);
    expect(writing.releaseSavedWriting).not.toHaveBeenCalled();
  });
  it("saves unfinished claims privately without publication or external sharing", async () => {
    await write(); await save();
    expect(writing.saveWritingSnapshot).toHaveBeenCalledTimes(1);
    expect(writing.releaseSavedWriting).not.toHaveBeenCalled();
    expect(distribution.shareReleasedWritingOnLinkedIn).not.toHaveBeenCalled();
    review(); expect(screen.getByRole("button", { name: "Publish on this website" })).toBeDisabled();
  });
  it("requires a saved revision, preview and explicit approval before release", async () => {
    await write(); declare(); review();
    expect(screen.getByRole("checkbox", { name: /approve public release/ })).toBeDisabled();
    await save();
    expect(screen.getByRole("checkbox", { name: /approve public release/ })).toBeDisabled();
    review(); fireEvent.click(screen.getByRole("checkbox", { name: /approve public release/ }));
    fireEvent.click(screen.getByRole("button", { name: "Publish on this website" }));
    expect(await screen.findByText("Version 1 is published on this website.")).toBeInTheDocument();
    expect(writing.releaseSavedWriting).toHaveBeenCalledWith("work-1", "revision-1");
    expect(writing.saveWritingSnapshot).toHaveBeenCalledTimes(1);
    expect(distribution.shareReleasedWritingOnLinkedIn).not.toHaveBeenCalled();
  });
  it("keeps a failed save intact and reuses its identity on retry", async () => {
    vi.mocked(writing.saveWritingSnapshot).mockRejectedValueOnce(new Error("Connection lost"));
    await write(); fireEvent.click(screen.getByRole("button", { name: "Save private revision" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Connection lost");
    expect(screen.getByLabelText("Manuscript")).toHaveValue("Supplied manuscript.");
    await save();
    const calls = vi.mocked(writing.saveWritingSnapshot).mock.calls;
    expect(calls[0][3]).toBe(calls[1][3]);
    expect(writing.createWritingWork).toHaveBeenCalledTimes(1);
  });
  it("offers a piece lost before its first save, and never writes over it", async () => {
    const backups = () => Array.from({ length: window.localStorage.length }, (_, index) => window.localStorage.key(index)!).filter(name => name.includes("writing:new:")).map(name => JSON.parse(window.localStorage.getItem(name)!).title as string).sort();
    await write(); declare();
    await waitFor(() => expect(backups()).toEqual(["My analysis"]), { timeout: 2000 });
    cleanup();
    render(<MemoryRouter><WritingStudioPage /></MemoryRouter>, { wrapper: PublicPageTestProvider });
    expect(await screen.findByRole("region", { name: "Unsaved local backup" })).toHaveTextContent("“My analysis”");
    fireEvent.click(screen.getByRole("button", { name: "Write a blank draft" }));
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Something else" } });
    await waitFor(() => expect(backups()).toEqual(["My analysis", "Something else"]), { timeout: 2000 });
    fireEvent.click(screen.getByRole("button", { name: "Restore unsaved edits" }));
    fireEvent.click(await screen.findByRole("button", { name: "Discard and continue" }));
    expect(await screen.findByLabelText("Manuscript")).toHaveValue("Supplied manuscript.");
    expect(screen.getByLabelText("Statement")).toHaveValue("Supplied claim.");
    await save();
    expect(backups()).toEqual(["Something else"]);
  });
  it("says why a save failed beside the button, and lets the author sign in without leaving", async () => {
    vi.mocked(writing.saveWritingSnapshot).mockRejectedValueOnce(new RequestError("Authentication required.", 401));
    await write(); fireEvent.click(screen.getByRole("button", { name: "Save private revision" }));
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("You have been signed out, so this was not saved. Your words are still here");
    expect(alert.parentElement).toContainElement(screen.getByRole("button", { name: "Save private revision" }));
    fireEvent.click(within(alert).getByRole("button", { name: "Sign in" }));
    expect(await screen.findByLabelText("Email address")).toBeInTheDocument();
    expect(screen.getByLabelText("Manuscript")).toHaveValue("Supplied manuscript.");
  });
  it("requires confirmation before replacing an unsaved draft", async () => {
    await write(); fireEvent.click(screen.getByRole("button", { name: "New writing" }));
    expect(screen.getByRole("alertdialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Keep editing" }));
    expect(screen.getByLabelText("Manuscript")).toHaveValue("Supplied manuscript.");
  });
  it("reopens the saved revision and its incomplete claim notes", async () => {
    vi.mocked(writing.fetchWritingWorks).mockResolvedValue([{ id: "work-2", kind: "essay", canonical_slug: "existing-letter", lifecycle_state: "draft" }]);
    vi.mocked(writing.fetchWritingDraft).mockResolvedValue({ title: "Existing letter", summary: "", body: "Saved text", revisionId: "r2", revisionNumber: 2, claims: [{ statement: "Unfinished claim", level: "", origin: "sourced", source: "" }] });
    render(<MemoryRouter><WritingStudioPage /></MemoryRouter>, { wrapper: PublicPageTestProvider });
    fireEvent.click(await screen.findByRole("button", { name: /existing letter/ }));
    expect(await screen.findByDisplayValue("Saved text")).toBeInTheDocument();
    expect(screen.getByLabelText("Statement")).toHaveValue("Unfinished claim");
    expect(screen.getByText("Saved · revision 2")).toBeInTheDocument();
  });
  it("filters the writing catalog, offers direct email announcement links, and withdraws a published release", async () => {
    vi.mocked(writing.fetchWritingWorks).mockResolvedValue([
      { id: "work-live", kind: "essay", canonical_slug: "initial-slug", latest_title: "Published Authorship Essay", latest_release_id: "rel-9", latest_release_number: 1, lifecycle_state: "released" },
      { id: "work-draft", kind: "essay", canonical_slug: "quiet-draft", latest_title: "Unfinished Notes", latest_revision_number: 3, lifecycle_state: "draft" },
    ]);
    vi.mocked(writing.fetchWritingDraft).mockResolvedValue({ title: "Published Authorship Essay", summary: "Summary", body: "Published body.", revisionId: "r1", revisionNumber: 1 });
    render(<MemoryRouter><WritingStudioPage /></MemoryRouter>, { wrapper: PublicPageTestProvider });
    expect(await screen.findByRole("button", { name: /Published Authorship Essay/ })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Filter your writing"), { target: { value: "Unfinished" } });
    expect(screen.queryByRole("button", { name: /Published Authorship Essay/ })).toBeNull();
    expect(screen.getByRole("button", { name: /Unfinished Notes/ })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Filter your writing"), { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Published Authorship Essay/ }));
    expect(await screen.findByRole("link", { name: /Email All-writing reader list/ })).toHaveAttribute("href", "/studio/newsletter?work=work-live&list=all");
    fireEvent.click(screen.getByText("Withdraw version 1 from public reading"));
    fireEvent.change(screen.getByLabelText("Withdrawal reason"), { target: { value: "Correction pending" } });
    fireEvent.click(screen.getByRole("button", { name: "Withdraw version 1" }));
    expect(await screen.findByText(/Version 1 has been withdrawn from public reading/)).toBeInTheDocument();
    expect(writing.withdrawWritingRelease).toHaveBeenCalledWith("rel-9", "Correction pending");
  });
});
