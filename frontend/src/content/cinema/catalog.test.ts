import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";

import { CINEMA_FILMS, CINEMA_RELEASED, PUBLIC_CINEMA_FILMS } from "./catalog";

describe("the films' release switch (ADR-0070)", () => {
  it("offers visitors no film while the media origin is unavailable", () => {
    expect(PUBLIC_CINEMA_FILMS).toEqual(CINEMA_RELEASED ? CINEMA_FILMS : []);
  });

  it("opens only once every film's poster and captions are in the site", () => {
    const missing = PUBLIC_CINEMA_FILMS.flatMap((film) => [film.posterUrl, film.captionsUrl, film.chaptersVttUrl])
      .filter((asset): asset is string => Boolean(asset))
      .filter((asset) => !existsSync(`public${asset}`));
    expect(missing).toEqual([]);
  });
});
