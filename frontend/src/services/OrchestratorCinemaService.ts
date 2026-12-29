import type {
  CinemaChapter,
  CinemaFilm,
  CinemaNextAction,
  CinemaPlacementSlot,
  CinemaPlacements,
  CinemaSourceLink,
  CinemaSurface,
} from "../content/cinema/catalog";
import { ORCHESTRATOR_BASE } from "../dot/orchestrator";
import { authedFetch } from "./orchestratorHttp";

const PUBLIC_CINEMA_BASE: string = (
  import.meta.env.VITE_ORCHESTRATOR_URL || ""
).replace(/\/+$/, "");

const DEV_OWNER_ID: string =
  import.meta.env.VITE_ORCHESTRATOR_OWNER_ID ||
  import.meta.env.VITE_PROFILE_DELIVERY_OWNER_ID ||
  "henok";

export function cinemaPublicAvailable(): boolean {
  return Boolean(PUBLIC_CINEMA_BASE);
}

export interface PublicCinemaResponse {
  works: CinemaFilm[];
  placements: Partial<CinemaPlacements>;
}

export interface StudioCinemaRelease {
  id: string;
  releaseNumber: number;
  durationSeconds: number;
  width: number;
  height: number;
  posterUrl: string;
  captionsUrl: string | null;
  chaptersVttUrl: string | null;
  streamBaseUrl: string | null;
  hasHls: boolean;
  publishedAt: string | null;
  withdrawnAt: string | null;
}

export interface StudioCinemaWork {
  id: string;
  slug: string;
  surface: CinemaSurface;
  kind: "Trailer" | "Visual essay" | "Short story";
  eyebrow: string;
  title: string;
  shortTitle: string;
  lead: string;
  description: string;
  contentNote: string | null;
  companionLabel: string | null;
  companionTo: string | null;
  aiDisclosure: string;
  youtubeUrl: string | null;
  lifecycleState: "draft" | "released" | "withdrawn";
  liveReleaseNumber: number | null;
  updatedAt: string | null;
  chapters: CinemaChapter[];
  sources: CinemaSourceLink[];
  nextActions: CinemaNextAction[];
  releases: StudioCinemaRelease[];
}

export interface StudioCinemaWorkspace {
  works: StudioCinemaWork[];
  placements: CinemaPlacements;
}

export interface CreateOrUpdateCinemaWorkInput {
  slug: string;
  surface: CinemaSurface;
  kind: "Trailer" | "Visual essay" | "Short story";
  eyebrow: string;
  title: string;
  shortTitle?: string;
  lead: string;
  description: string;
  contentNote?: string | null;
  companionLabel?: string | null;
  companionTo?: string | null;
  aiDisclosure: string;
  youtubeUrl?: string | null;
  chapters?: CinemaChapter[];
  sources?: CinemaSourceLink[];
  nextActions?: CinemaNextAction[];
}

function studioApiUrl(path: string): string {
  if (!ORCHESTRATOR_BASE) {
    throw new Error("Orchestrator is not configured (`VITE_ORCHESTRATOR_URL`).");
  }
  return `${ORCHESTRATOR_BASE}${path}`;
}

async function parseError(res: Response, fallback: string): Promise<Error> {
  try {
    const body = (await res.json()) as { detail?: string; message?: string };
    return new Error(body.detail || body.message || fallback);
  } catch {
    return new Error(fallback);
  }
}

export async function fetchPublicCinemaCatalog(
  signal?: AbortSignal,
): Promise<PublicCinemaResponse | null> {
  if (!PUBLIC_CINEMA_BASE) return null;
  const res = await fetch(`${PUBLIC_CINEMA_BASE}/v1/cinema/public`, {
    method: "GET",
    credentials: "omit",
    signal,
  });
  if (!res.ok) return null;
  return (await res.json()) as PublicCinemaResponse;
}

export async function fetchStudioCinemaWorkspace(
  signal?: AbortSignal,
): Promise<StudioCinemaWorkspace> {
  const res = await authedFetch(studioApiUrl("/v1/cinema/studio"), {
    method: "GET",
    signal,
  });
  if (!res.ok) throw await parseError(res, "Could not load Studio films.");
  return (await res.json()) as StudioCinemaWorkspace;
}

export async function saveStudioCinemaWork(
  input: CreateOrUpdateCinemaWorkInput,
  workId?: string,
): Promise<StudioCinemaWork> {
  const url = studioApiUrl(
    workId ? `/v1/cinema/works/${encodeURIComponent(workId)}` : "/v1/cinema/works",
  );
  const res = await authedFetch(url, {
    method: workId ? "PATCH" : "POST",
    json: input,
  });
  if (!res.ok) throw await parseError(res, "Could not save film metadata.");
  return (await res.json()) as StudioCinemaWork;
}

export async function uploadStudioCinemaRelease(params: {
  workId: string;
  videoFile: File;
  posterFile?: File | null;
  captionsFile?: File | null;
  publish: boolean;
  placementSlot?: CinemaPlacementSlot | "";
  onProgress?: (percent: number) => void;
}): Promise<StudioCinemaWork> {
  const hasAttachments = Boolean(params.posterFile || params.captionsFile);
  const query = new URLSearchParams();
  query.set("publish", params.publish && !hasAttachments ? "true" : "false");
  if (params.publish && !hasAttachments && params.placementSlot) {
    query.set("placement_slot", params.placementSlot);
  }

  const url = studioApiUrl(
    `/v1/cinema/works/${encodeURIComponent(params.workId)}/upload?${query.toString()}`,
  );

  let updated = await new Promise<StudioCinemaWork>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url);
    xhr.withCredentials = true;
    xhr.setRequestHeader(
      "Content-Type",
      params.videoFile.type || "video/mp4",
    );
    if (import.meta.env.DEV) {
      xhr.setRequestHeader("X-Owner-Id", DEV_OWNER_ID);
    }
    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && params.onProgress) {
        params.onProgress(Math.round((event.loaded / event.total) * 100));
      }
    };
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          resolve(JSON.parse(xhr.responseText) as StudioCinemaWork);
        } catch {
          reject(new Error("Invalid response from server."));
        }
      } else {
        try {
          const parsed = JSON.parse(xhr.responseText) as { detail?: string };
          reject(new Error(parsed.detail || `Upload failed (HTTP ${xhr.status}).`));
        } catch {
          reject(new Error(`Upload failed (HTTP ${xhr.status}).`));
        }
      }
    };
    xhr.onerror = () => reject(new Error("Network error during video upload."));
    xhr.send(params.videoFile);
  });

  const newestRelease = updated.releases[0]?.releaseNumber;
  if (!newestRelease) return updated;

  if (params.posterFile) {
    const dot = params.posterFile.name.lastIndexOf(".");
    const ext = dot >= 0 ? params.posterFile.name.slice(dot + 1).toLowerCase() : "webp";
    const res = await authedFetch(
      studioApiUrl(
        `/v1/cinema/works/${encodeURIComponent(params.workId)}/releases/${newestRelease}/poster?ext=${encodeURIComponent(ext)}`,
      ),
      {
        method: "PUT",
        blob: params.posterFile,
        contentType: params.posterFile.type || "image/webp",
      },
    );
    if (!res.ok) throw await parseError(res, "Could not attach poster image.");
    updated = (await res.json()) as StudioCinemaWork;
  }

  if (params.captionsFile) {
    const text = await params.captionsFile.text();
    const res = await authedFetch(
      studioApiUrl(
        `/v1/cinema/works/${encodeURIComponent(params.workId)}/releases/${newestRelease}/captions`,
      ),
      {
        method: "PUT",
        text,
      },
    );
    if (!res.ok) throw await parseError(res, "Could not attach captions.");
    updated = (await res.json()) as StudioCinemaWork;
  }

  if (params.publish && hasAttachments) {
    updated = await publishStudioCinemaRelease(
      params.workId,
      newestRelease,
      params.placementSlot || undefined,
    );
  }

  return updated;
}

export async function publishStudioCinemaRelease(
  workId: string,
  releaseNumber: number,
  placementSlot?: CinemaPlacementSlot,
): Promise<StudioCinemaWork> {
  const qs = placementSlot
    ? `?placement_slot=${encodeURIComponent(placementSlot)}`
    : "";
  const url = studioApiUrl(
    `/v1/cinema/works/${encodeURIComponent(workId)}/releases/${releaseNumber}/publish${qs}`,
  );
  const res = await authedFetch(url, { method: "POST" });
  if (!res.ok) throw await parseError(res, "Could not publish film release.");
  return (await res.json()) as StudioCinemaWork;
}

export async function withdrawStudioCinemaWork(
  workId: string,
): Promise<StudioCinemaWork> {
  const url = studioApiUrl(
    `/v1/cinema/works/${encodeURIComponent(workId)}/withdraw`,
  );
  const res = await authedFetch(url, { method: "POST" });
  if (!res.ok) throw await parseError(res, "Could not withdraw film.");
  return (await res.json()) as StudioCinemaWork;
}

export async function updateStudioCinemaPlacements(
  placements: Partial<CinemaPlacements>,
): Promise<CinemaPlacements> {
  const url = studioApiUrl("/v1/cinema/placements");
  const res = await authedFetch(url, {
    method: "PUT",
    json: { placements },
  });
  if (!res.ok) throw await parseError(res, "Could not update film placements.");
  const data = (await res.json()) as { placements: CinemaPlacements };
  return data.placements;
}
