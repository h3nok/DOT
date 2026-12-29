import { useEffect, useMemo, useState } from "react";

import {
  CINEMA_FILMS,
  PUBLIC_CINEMA_FILMS,
  PUBLIC_CINEMA_PLACEMENTS,
  findCinemaFilm,
  mergeCinemaCatalog,
  type CinemaFilm,
  type CinemaPlacementSlot,
  type CinemaPlacements,
} from "../../content/cinema/catalog";
import {
  cinemaPublicAvailable,
  fetchPublicCinemaCatalog,
} from "../../services/OrchestratorCinemaService";

interface CachedCatalog {
  films: CinemaFilm[];
  placements: CinemaPlacements;
}

let cachedLiveCatalog: CachedCatalog | null = null;
let inflightRequest: Promise<CachedCatalog | null> | null = null;

export function resetCinemaCatalogCache(): void {
  cachedLiveCatalog = null;
  inflightRequest = null;
}

function loadLiveCatalog(): Promise<CachedCatalog | null> {
  if (cachedLiveCatalog) return Promise.resolve(cachedLiveCatalog);
  if (!cinemaPublicAvailable()) return Promise.resolve(null);
  if (inflightRequest) return inflightRequest;
  inflightRequest = fetchPublicCinemaCatalog()
    .then((res) => {
      if (!res) return null;
      const merged = mergeCinemaCatalog(res.works, res.placements);
      cachedLiveCatalog = merged;
      return merged;
    })
    .catch(() => null)
    .finally(() => {
      inflightRequest = null;
    });
  return inflightRequest;
}

/**
 * Resolves the released baseline cinema catalogue immediately (`0ms`), then
 * overlays any live films or placement-slot changes published in `/studio/films`.
 */
export function useCinemaCatalog(): {
  films: CinemaFilm[];
  placements: CinemaPlacements;
  loading: boolean;
} {
  const hasOrchestrator = cinemaPublicAvailable();
  const [live, setLive] = useState<CachedCatalog | null>(cachedLiveCatalog);
  const [loading, setLoading] = useState<boolean>(
    hasOrchestrator && cachedLiveCatalog === null,
  );

  useEffect(() => {
    if (!hasOrchestrator) {
      setLoading(false);
      return;
    }
    if (cachedLiveCatalog) {
      setLive(cachedLiveCatalog);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    void loadLiveCatalog().then((next) => {
      if (!cancelled) {
        if (next) setLive(next);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [hasOrchestrator]);

  return useMemo(
    () => ({
      ...(live ?? {
        films: [...PUBLIC_CINEMA_FILMS],
        placements: PUBLIC_CINEMA_PLACEMENTS,
      }),
      loading,
    }),
    [live, loading],
  );
}

export function useCinemaPlacement(
  slot?: CinemaPlacementSlot,
  explicitSlug?: string,
): CinemaFilm | null {
  const { films, placements } = useCinemaCatalog();
  if (explicitSlug) {
    return (
      findCinemaFilm(explicitSlug, films) ??
      findCinemaFilm(explicitSlug, CINEMA_FILMS)
    );
  }
  const targetSlug = slot ? placements[slot] : null;
  if (!targetSlug) return null;
  return findCinemaFilm(targetSlug, films);
}
