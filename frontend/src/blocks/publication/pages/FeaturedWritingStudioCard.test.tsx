import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import AMM from "../../../content/amm.json";
import { useSiteContent } from "../../../content/editable";
import { fetchWritingIndex, type WritingIndex } from "../../blog/writingIndex";
import { FeaturedWritingStudioCard } from "./FeaturedWritingStudioCard";

vi.mock("../../../content/editable", () => ({ useSiteContent: vi.fn() }));
vi.mock("../../blog/writingIndex", async (original) => ({
  ...(await original<typeof import("../../blog/writingIndex")>()),
  fetchWritingIndex: vi.fn(),
}));

const save = vi.fn();
const revert = vi.fn();
let currentPick = "";

const CATALOG: WritingIndex = {
  unavailable: [],
  entries: [
    {
      key: "writing:myth",
      title: "Death by American Myth",
      summary: "Latest letter.",
      date: "2026-12-09",
      releasedAt: "2026-12-09T18:00:00Z",
      href: "/writing/myth",
      note: null,
      label: AMM.series,
      format: "letter",
      isChapter: false,
    },
    {
      key: "essay:amm-book-chapter-four-authorship-without-dominance",
      title: "Chapter Four: Authorship Without Dominance",
      summary: "Book chapter.",
      date: "2026-11-03",
      href: "/essays/amm-book-chapter-four-authorship-without-dominance",
      note: "18 min read",
      label: AMM.series,
      format: "essay",
      isChapter: true,
    },
    {
      key: "essay:amm-ai-will-not-kill-you",
      title: "AI will not kill you. The one saying that it will, will",
      summary: "Earlier letter.",
      date: "2026-09-20",
      href: "/essays/amm-ai-will-not-kill-you",
      note: "9 min read",
      label: AMM.series,
      format: "letter",
      isChapter: false,
    },
  ],
};

beforeEach(() => {
  currentPick = "";
  save.mockReset().mockImplementation(async (_key: string, next: string) => {
    currentPick = next;
  });
  revert.mockReset().mockImplementation(async () => {
    currentPick = "";
  });
  vi.mocked(useSiteContent).mockImplementation(() => ({
    resolve: (_key: string, fallback: string) => currentPick || fallback,
    save,
    revert,
    canEdit: true,
  }) as unknown as ReturnType<typeof useSiteContent>);
  vi.mocked(fetchWritingIndex).mockResolvedValue(CATALOG);
});

describe("FeaturedWritingStudioCard", () => {
  it("defaults to automatic latest standalone piece and lets the admin pin or reset in Studio", async () => {
    const view = render(
      <MemoryRouter>
        <FeaturedWritingStudioCard surface="home" />
      </MemoryRouter>,
    );

    expect(await screen.findByText("Death by American Myth")).toBeInTheDocument();
    expect(screen.getByText("Automatic · Latest piece")).toBeInTheDocument();

    const select = screen.getByRole("combobox", { name: "Featured item on DOT Home" });
    expect(select).toHaveValue("");

    fireEvent.change(select, { target: { value: "essay:amm-ai-will-not-kill-you" } });
    expect(save).toHaveBeenCalledWith(
      "site.home.featured-writing",
      "essay:amm-ai-will-not-kill-you",
      { publish: true },
    );
    expect(await screen.findByRole("status")).toHaveTextContent(
      "Featured on DOT Home: “AI will not kill you. The one saying that it will, will”.",
    );

    view.rerender(
      <MemoryRouter>
        <FeaturedWritingStudioCard surface="home" />
      </MemoryRouter>,
    );
    expect(screen.getByText("Pinned in Studio")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Use latest automatically" }));
    expect(revert).toHaveBeenCalledWith("site.home.featured-writing");
    expect(await screen.findByRole("status")).toHaveTextContent(
      "DOT Home now features the latest published piece automatically.",
    );
  });

  it("manages AMM Home separately under site.amm.featured-writing", async () => {
    render(
      <MemoryRouter>
        <FeaturedWritingStudioCard surface="amm" />
      </MemoryRouter>,
    );

    const select = await screen.findByRole("combobox", { name: "Featured item on AMM Home" });
    fireEvent.change(select, { target: { value: "writing:myth" } });
    expect(save).toHaveBeenCalledWith("site.amm.featured-writing", "writing:myth", { publish: true });
  });
});
