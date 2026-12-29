import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import {
  CinemaPlayer,
  SectionTrailerTrigger,
  parseWebVtt,
  resetCinemaCatalogCache,
} from "./index";
import CinemaScreeningPage from "../../blocks/films/CinemaScreeningPage";
import { CINEMA_FILMS, findCinemaFilm } from "../../content/cinema/catalog";
import { PublicPageTestProvider } from "../../test/PublicPageTestProvider";

describe("parseWebVtt", () => {
  it("parses standard WebVTT timestamps and multi-line cues", () => {
    const cues = parseWebVtt(`WEBVTT

00:00:13.667 --> 00:00:17.500
“We’re the greatest country on Earth.”

00:01:08.625 --> 00:01:13.667
Chapter 01 · The Faith We Practice
The Apple and the Tree
`);
    expect(cues).toHaveLength(2);
    expect(cues[0]).toMatchObject({
      index: 0,
      start: 13.667,
      end: 17.5,
      text: "“We’re the greatest country on Earth.”",
    });
    expect(cues[1]).toMatchObject({
      index: 1,
      text: "Chapter 01 · The Faith We Practice The Apple and the Tree",
    });
  });
});

describe("CinemaPlayer & SectionTrailerTrigger (ADR-0070)", () => {
  const witness = findCinemaFilm("the-missing-witness", CINEMA_FILMS)!;

  it("renders a quiet unframed poster with zero <video> or toolbar clutter before Play (L1, L10)", () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    const { container } = render(
      <MemoryRouter>
        <CinemaPlayer film={witness} />
      </MemoryRouter>,
    );

    expect(container.querySelector("video")).toBeNull();
    expect(container.querySelector(".cinema-deck")).toBeNull();
    expect(container.querySelector("img.cinema-poster")).toHaveAttribute(
      "src",
      witness.posterUrl,
    );

    fireEvent.click(screen.getByRole("button", { name: /Play The Missing Witness/i }));
    const video = container.querySelector("video");
    expect(video).not.toBeNull();
    expect(video).toHaveAttribute("width", String(witness.width));
    expect(video).toHaveAttribute("height", String(witness.height));
  });

  it("stops on natural completion with reading actions and Replay — never autoplay-next (L2, L3)", () => {
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    const { container } = render(
      <MemoryRouter>
        <CinemaPlayer film={witness} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Play The Missing Witness/i }));
    const video = container.querySelector("video")!;
    fireEvent.ended(video);

    const completion = screen.getByRole("region", { name: "Film completed" });
    expect(completion).toHaveTextContent("End of film");
    expect(screen.getByRole("button", { name: /Replay from 0:00/i })).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Read Chapter One of the Manifesto" }),
    ).toHaveAttribute("href", "/essays/amm-book-chapter-one-the-leech");
  });

  it("reveals hairline segmented chapter timeline, chapter drawer, and subtitles toggle once started", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("WEBVTT\n\n00:00:00.000 --> 00:00:04.000\nHello\n", { status: 200 }));
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());
    const { container } = render(
      <MemoryRouter>
        <CinemaPlayer film={witness} />
      </MemoryRouter>,
    );

    fireEvent.click(screen.getByRole("button", { name: /Play The Missing Witness/i }));

    // One physical scrubber segment per chapter
    expect(container.querySelectorAll(".cinema-segment")).toHaveLength(
      witness.chapters.length,
    );

    // Open in-frame chapter drawer from the active chapter trigger
    fireEvent.click(screen.getByRole("button", { name: "Chapters" }));
    const drawer = screen.getByRole("region", { name: "Film chapters" });
    expect(drawer).toHaveTextContent("The Leech");

    // Subtitles toggle
    const ccButton = screen.getByRole("button", { name: "Subtitles" });
    expect(ccButton).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(ccButton);
    expect(ccButton).toHaveAttribute("aria-pressed", "true");
    await Promise.resolve();
  });

  it("keeps slot triggers hidden when no film is published to a slot, and opens native <dialog> when resolved", () => {
    resetCinemaCatalogCache();
    vi.spyOn(HTMLMediaElement.prototype, "play").mockImplementation(() => Promise.resolve());

    const { container: unpublished } = render(
      <MemoryRouter>
        <SectionTrailerTrigger slot="dot_home" label="Watch the trailer" />
      </MemoryRouter>,
    );
    expect(unpublished.querySelector("button")).toBeNull();

    const { container } = render(
      <MemoryRouter>
        <SectionTrailerTrigger filmSlug="digital-organism-theory" label="Watch the trailer" />
      </MemoryRouter>,
    );

    expect(container.querySelector("dialog")).toBeNull();
    expect(container.querySelector("video")).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Watch the trailer/i }));
    const dialog = container.querySelector("dialog.cinema-theater");
    expect(dialog).not.toBeNull();
    expect(dialog).toHaveAttribute("closedby", "any");
    expect(screen.getByRole("link", { name: /Screening room/i })).toHaveAttribute(
      "href",
      "/films/digital-organism-theory",
    );
  });
});

describe("CinemaScreeningPage (/films/:slug)", () => {
  it("renders The Missing Witness screening room with chapters, content note, and cited sources", () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: 200 }));
    render(
      <MemoryRouter initialEntries={["/films/the-missing-witness"]}>
        <Routes>
          <Route path="/films/:slug" element={<CinemaScreeningPage catalog={CINEMA_FILMS} />} />
        </Routes>
      </MemoryRouter>,
      { wrapper: PublicPageTestProvider },
    );

    expect(
      screen.getByRole("heading", { level: 1, name: "The Missing Witness" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/written testimony about child sexual abuse/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /06.*The Leech/s })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Kalla & Broockman/ })).toHaveAttribute(
      "href",
      "https://doi.org/10.1111/ajps.12180",
    );
  });

  it("redirects unknown or unpublished film slugs cleanly to /academy/films", async () => {
    resetCinemaCatalogCache();
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json({ works: [], placements: {} }),
    );
    render(
      <MemoryRouter initialEntries={["/films/does-not-exist"]}>
        <Routes>
          <Route path="/films/:slug" element={<CinemaScreeningPage />} />
          <Route path="/academy/films" element={<p>Films catalogue</p>} />
        </Routes>
      </MemoryRouter>,
      { wrapper: PublicPageTestProvider },
    );

    expect(await screen.findByText("Films catalogue")).toBeInTheDocument();
  });
});
