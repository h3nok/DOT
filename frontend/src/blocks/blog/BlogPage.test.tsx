import { fireEvent, render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import BlogPage from "./BlogPage";
import { fetchEssayIndex } from "../../content/essays/essays";
import { fetchReleasedWriting } from "../../services/OrchestratorWritingService";
import { OrganismProvider } from "../../organism/OrganismContext";
import { ThemeProvider } from "../../shared/contexts/SimpleThemeContext";

vi.mock("../../content/essays/essays", async (original) => ({
  ...await original<typeof import("../../content/essays/essays")>(),
  fetchEssayIndex: vi.fn(),
}));
vi.mock("../../services/OrchestratorWritingService", async (original) => ({
  ...await original<typeof import("../../services/OrchestratorWritingService")>(),
  fetchReleasedWriting: vi.fn(),
}));
afterEach(() => {
  vi.mocked(fetchEssayIndex).mockReset();
  vi.mocked(fetchReleasedWriting).mockReset();
});

const essay = (slug: string, published: string) => ({
  slug, title: `Essay ${slug}`, summary: "", published, updated: null,
  levels: [], concepts: [], words: 100, readingMinutes: 1,
});
const writing = (id: string, released: string) => ({
  work_id: id, work_slug: id, title: `Letter ${id}`, summary: "A letter.", kind: "essay",
  release_number: 1, released_at: `${released}T12:00:00Z`, withdrawn_at: null,
});
const open = (path = "/blog") => render(
  <ThemeProvider>
    <OrganismProvider>
      <MemoryRouter initialEntries={[path]}><BlogPage /></MemoryRouter>
    </OrganismProvider>
  </ThemeProvider>,
);
const titles = () => within(screen.getByRole("list", { name: "Posts, newest first" }))
  .getAllByRole("heading").map((heading) => heading.textContent);

describe("BlogPage", () => {
  it("balances building and inquiry, keeps the series distinct, and offers direct project contact", async () => {
    vi.mocked(fetchEssayIndex).mockResolvedValue([]);
    vi.mocked(fetchReleasedWriting).mockResolvedValue([]);
    open();
    expect(await screen.findByText("No posts yet.")).toBeInTheDocument();
    const startingPoint = within(screen.getByRole("region", { name: "Consciousness: A Digital Organism" }));
    expect(startingPoint.getByRole("link", { name: "Read Book One" })).toHaveAttribute("href", "/book/digital-organism-theory");
    fireEvent.click(startingPoint.getByText("Start with a passage"));
    expect(startingPoint.getByText("Start here · From Book One")).toBeVisible();
    expect(startingPoint.getByRole("link", { name: "Read the passage" })).toHaveAttribute("href", "/book/digital-organism-theory/the-painting#learning-to-see-from-between-paintings");
    expect(screen.getAllByRole("link", { name: "View projects" })[0]).toHaveAttribute("href", "/about#about-products");
    const series = within(screen.getByRole("region", { name: "The American Millennial Manifesto" }));
    expect(series.getByRole("link", { name: "Explore AMM" })).toHaveAttribute("href", "/amm");
    expect(series.getByRole("img", { name: /flag-patterned cow carries a two-headed Leech/ })).toHaveAttribute("src", "/amm/media/host2-1280.webp");
    fireEvent.click(series.getByText("Read a letter"));
    expect(series.getByRole("link", { name: "AI will not kill you. The one saying that it will, will" })).toHaveAttribute("href", expect.stringMatching(/^https:\/\/www.linkedin.com\/pulse\//));
    expect(screen.getByRole("link", { name: "Discuss a project" })).toHaveAttribute("href", "/contact?purpose=project");
    expect(screen.getByRole("link", { name: "Follow with RSS" })).toHaveAttribute("href", "/feed.xml");
    expect(screen.getByRole("link", { name: "Open the reader list" })).toHaveAttribute("href", "/readers");
    expect(screen.queryByRole("list", { name: "Posts, newest first" })).toBeNull();
  });

  it("merges essays and released writing, newest first, with a stated end", async () => {
    vi.mocked(fetchEssayIndex).mockResolvedValue([essay("amm-chapter-one-the-leech", "2026-09-01")]);
    vi.mocked(fetchReleasedWriting).mockResolvedValue([writing("awork_new", "2026-10-05")]);
    open();
    expect(await screen.findByRole("list", { name: "Posts, newest first" })).toBeInTheDocument();
    expect(titles()).toEqual(["Letter awork_new", "Essay amm-chapter-one-the-leech"]);
    const dotPost = screen.getByRole("link", { name: "Letter awork_new" });
    const ammPost = screen.getByRole("link", { name: "Essay amm-chapter-one-the-leech" });
    expect(dotPost).toHaveAttribute("href", "/writing/awork_new");
    expect(dotPost).toHaveAttribute("data-house", "dot");
    expect(ammPost).toHaveAttribute("data-house", "amm");
    expect(screen.getByRole("region", { name: "Consciousness: A Digital Organism" })).toHaveAttribute("data-house", "dot");
    expect(screen.getByRole("region", { name: "The American Millennial Manifesto" })).toHaveAttribute("data-house", "amm");
    expect(screen.getByText(/End of list/)).toBeInTheDocument();
    expect(screen.queryByRole("navigation", { name: "Blog pages" })).toBeNull();
  });

  it("pages explicitly instead of loading more on scroll", async () => {
    vi.mocked(fetchEssayIndex).mockResolvedValue(
      Array.from({ length: 12 }, (_, index) => essay(`e${index}`, `2026-09-${String(index + 1).padStart(2, "0")}`)),
    );
    vi.mocked(fetchReleasedWriting).mockResolvedValue([]);
    open("/blog?page=2");
    expect(await screen.findByText("Page 2 of 2")).toBeInTheDocument();
    expect(titles()).toEqual(["Essay e1", "Essay e0"]);
    expect(screen.getByRole("link", { name: "Newer posts" })).toHaveAttribute("href", "/blog?page=1");
  });

  it("keeps what loaded when one source is down and can recover without claiming the archive is complete", async () => {
    vi.mocked(fetchEssayIndex).mockResolvedValue([essay("kept", "2026-09-01")]);
    vi.mocked(fetchReleasedWriting).mockRejectedValueOnce(new Error("down"))
      .mockResolvedValueOnce([writing("recovered", "2026-10-05")]);
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("Some writing could not be loaded.");
    expect(titles()).toEqual(["Essay kept"]);
    expect(screen.queryByText(/End of list/)).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByRole("link", { name: "Letter recovered" })).toBeInTheDocument();
    expect(titles()).toEqual(["Letter recovered", "Essay kept"]);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText(/End of list/)).toBeInTheDocument();
  });

  it("offers a way to read when neither archive can load", async () => {
    vi.mocked(fetchEssayIndex).mockRejectedValue(new Error("down"));
    vi.mocked(fetchReleasedWriting).mockRejectedValue(new Error("down"));
    open();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read Book One" })).toHaveAttribute("href", "/book/digital-organism-theory");
    expect(screen.queryByText(/Nothing has been posted here yet/)).toBeNull();
  });
});
