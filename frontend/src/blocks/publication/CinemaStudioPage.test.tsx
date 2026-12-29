import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import CinemaStudioPage from "./CinemaStudioPage";
import * as cinemaService from "../../services/OrchestratorCinemaService";
import { PublicPageTestProvider } from "../../test/PublicPageTestProvider";

describe("CinemaStudioPage (/studio/films)", () => {
  it("loads works and placements, updates surface slots, and creates a new film work", async () => {
    vi.spyOn(cinemaService, "fetchStudioCinemaWorkspace").mockResolvedValue({
      works: [
        {
          id: "cin_1",
          slug: "the-missing-witness",
          surface: "both",
          kind: "Visual essay",
          eyebrow: "DOT · AMM",
          title: "The Missing Witness",
          shortTitle: "The Missing Witness",
          lead: "How often have you said Fine?",
          description: "Visual essay.",
          contentNote: null,
          companionLabel: null,
          companionTo: null,
          aiDisclosure: "Author directed.",
          youtubeUrl: null,
          lifecycleState: "released",
          liveReleaseNumber: 1,
          updatedAt: "2026-12-29T00:00:00Z",
          chapters: [],
          sources: [],
          nextActions: [],
          releases: [
            {
              id: "crl_1",
              releaseNumber: 1,
              durationSeconds: 1164,
              width: 1920,
              height: 1080,
              posterUrl: "/cinema/the-missing-witness/poster.webp",
              captionsUrl: "/cinema/the-missing-witness/captions.en.vtt",
              chaptersVttUrl: null,
              streamBaseUrl: "/__cinema/films/the-missing-witness/v1",
              hasHls: true,
              publishedAt: "2026-12-29T00:00:00Z",
              withdrawnAt: null,
            },
          ],
        },
      ],
      placements: {
        dot_home: null,
        amm_home: null,
        book_one: null,
        academy_lead: "the-missing-witness",
      },
    });

    const savePlacementsSpy = vi
      .spyOn(cinemaService, "updateStudioCinemaPlacements")
      .mockResolvedValue({
        dot_home: "the-missing-witness",
        amm_home: null,
        book_one: null,
        academy_lead: "the-missing-witness",
      });

    const saveWorkSpy = vi
      .spyOn(cinemaService, "saveStudioCinemaWork")
      .mockResolvedValue({
        id: "cin_2",
        slug: "new-flagship-trailer",
        surface: "amm",
        kind: "Trailer",
        eyebrow: "AMM",
        title: "New Flagship Trailer",
        shortTitle: "New Flagship Trailer",
        lead: "Opening line.",
        description: "Synopsis.",
        contentNote: null,
        companionLabel: null,
        companionTo: null,
        aiDisclosure: "Author directed.",
        youtubeUrl: null,
        lifecycleState: "draft",
        liveReleaseNumber: null,
        updatedAt: "2026-12-29T00:00:00Z",
        chapters: [],
        sources: [],
        nextActions: [],
        releases: [],
      });

    render(
      <MemoryRouter initialEntries={["/studio/films"]}>
        <Routes>
          <Route path="/studio/films" element={<CinemaStudioPage />} />
        </Routes>
      </MemoryRouter>,
      { wrapper: PublicPageTestProvider },
    );

    expect(
      await screen.findByRole("heading", { name: /Films & placements/i }),
    ).toBeInTheDocument();

    // Update DOT Home Hero placement slot and save.
    const dotSlot = screen.getByLabelText("DOT Home Hero");
    fireEvent.change(dotSlot, { target: { value: "the-missing-witness" } });
    fireEvent.click(screen.getByRole("button", { name: /Save placements/i }));

    await waitFor(() => {
      expect(savePlacementsSpy).toHaveBeenCalledWith(
        expect.objectContaining({ dot_home: "the-missing-witness" }),
      );
    });
    expect(
      await screen.findByText("Surface placements updated."),
    ).toBeInTheDocument();

    // Switch to "+ New film" and create a work.
    fireEvent.click(screen.getByRole("link", { name: /New film/i }));
    fireEvent.change(screen.getByLabelText(/Title \*/i), {
      target: { value: "New Flagship Trailer" },
    });
    fireEvent.click(screen.getByRole("button", { name: /Create film work/i }));

    await waitFor(() => {
      expect(saveWorkSpy).toHaveBeenCalledWith(
        expect.objectContaining({
          slug: "new-flagship-trailer",
          title: "New Flagship Trailer",
        }),
        undefined,
      );
    });
  });
});
