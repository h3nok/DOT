import { authedFetch } from "./orchestratorHttp";
import { ORCHESTRATOR_URL } from "./OrchestratorPublicationService";
import { liveOrStored, RequestError, storedCopy } from "./storedCopies";
import type { LedgerClaim, LedgerSource } from "../content/publications/claimLedger.js";

export interface WritingWorkspace { id: string; title: string; slug: string }
export interface WritingWork {
  id: string;
  canonical_slug: string;
  kind: string;
  lifecycle_state: string;
  latest_title?: string | null;
  latest_summary?: string | null;
  latest_revision_number?: number;
  updated_at?: string | null;
  latest_release_id?: string | null;
  latest_release_number?: number;
  public_address?: string | null;
  series?: string | null;
  format?: string | null;
}
export interface WritingRevision { id: string; title: string; summary: string | null; revision_number: number }
export interface WritingPresentation {
  format: "essay" | "case-study" | "letter";
  series: string;
  cover: { path: string; alt: string; caption: string } | null;
  levels: Array<Exclude<WritingClaim["level"], "">>;
  concepts: string[];
  published?: string | null;
  updated?: string | null;
}
export interface WritingAsset {
  id?: string; path: string; src: string; width: number; height: number; bytes: number;
  data_base64?: string; source_revision_id?: string;
}
export const emptyPresentation = (): WritingPresentation => ({ format: "essay", series: "", cover: null, levels: [], concepts: [] });
export interface WritingDraft {
  title: string; summary: string; body: string; claims?: WritingClaim[];
  presentation?: WritingPresentation; assets?: WritingAsset[];
  revisionId?: string; revisionNumber?: number;
}
export interface WritingClaim {
  statement: string;
  level: "" | "Observation" | "Model" | "Hypothesis" | "Speculation";
  origin: "author_originated" | "sourced" | "no_external_source";
  source: string;
  locator?: string;
}
export const emptyClaim = (): WritingClaim => ({ statement: "", level: "", origin: "author_originated", source: "" });
export interface WritingRelease {
  id?: string;
  release_number: number;
  release_status: string;
  released_at?: string | null;
  withdrawn_at?: string | null;
  withdrawal_reason?: string | null;
}
export interface ReleasedWriting {
  work_id: string; work_slug: string; title: string; summary: string | null;
  kind: string; release_number: number; released_at: string;
  withdrawn_at: string | null;
  withdrawal_reason?: string | null;
  presentation?: WritingPresentation;
  cover?: { src: string; alt: string; caption?: string; width: number; height: number } | null;
  /** The readable address in use; absent for a title without Latin words (ADR-0066). */
  address?: string | null;
  former_addresses?: string[];
}
export interface WritingDelivery {
  manifest?: {
    title: string; summary: string | null;
    release: { number: number };
    revision: { content_hash: string };
    claims: LedgerClaim[];
    sources?: LedgerSource[];
    presentation?: WritingPresentation;
    assets?: Array<WritingAsset & { sha256: string }>;
  };
  body_ref?: string;
  released_at?: string;
  address?: string | null;
  withdrawn?: boolean;
  title?: string;
  reason?: string;
}

const base = `${ORCHESTRATOR_URL.replace(/\/$/, "")}/v1/academy`;
const space = import.meta.env.VITE_ACADEMY_SPACE_SLUG || "dot-academy";

async function json<T>(response: Response): Promise<T> {
  if (!response.ok) {
    const payload = await response.json().catch(() => null);
    const detail = payload?.detail ?? payload?.error?.message;
    throw new RequestError(typeof detail === "string" ? detail : `The writing request could not complete (${response.status}).`, response.status);
  }
  return response.json() as Promise<T>;
}

/** The session that opened the Studio has ended: signing in again, not trying again, is what helps. */
export const isSignedOut = (reason: unknown) => reason instanceof RequestError && reason.status === 401;

async function privateRequest<T>(path: string, payload?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await authedFetch(`${base}${path}`, {
    sessionOnly: true, method: payload === undefined ? "GET" : "POST", json: payload, signal,
  }).catch((reason: unknown) => {
    // Browsers report an unreachable server as a TypeError reading "Failed to fetch".
    if (reason instanceof TypeError) throw new RequestError("The server could not be reached. Check your connection, then try again.", 0);
    throw reason;
  });
  return json<T>(response);
}

export const fetchWritingWorkspace = (signal?: AbortSignal) => privateRequest<WritingWorkspace>(`/workspace?space=${encodeURIComponent(space)}`, undefined, signal);
export const fetchWritingWorks = (spaceId: string, signal?: AbortSignal) => privateRequest<WritingWork[]>(`/spaces/${encodeURIComponent(spaceId)}/works`, undefined, signal);
export const createWritingWork = (spaceId: string, slug: string) => privateRequest<WritingWork>(`/spaces/${encodeURIComponent(spaceId)}/works`, { kind: "essay", canonical_slug: slug });
export async function fetchWritingDraft(workId: string): Promise<WritingDraft | null> {
  const revisions = await privateRequest<WritingRevision[]>(`/works/${encodeURIComponent(workId)}/revisions`);
  const revision = revisions.sort((first, second) => second.revision_number - first.revision_number)[0];
  if (!revision) return null;
  const response = await authedFetch(`${base}/revisions/${encodeURIComponent(revision.id)}/body?include_claims=true`, { sessionOnly: true });
  if (!response.ok) throw new Error("The saved manuscript could not be opened.");
  const editor = await response.json() as { body: string; claims: WritingClaim[]; presentation?: WritingPresentation; assets?: WritingAsset[] };
  return {
    title: revision.title, summary: revision.summary || "", body: editor.body, claims: editor.claims,
    revisionId: revision.id, revisionNumber: revision.revision_number,
    presentation: editor.presentation ?? emptyPresentation(),
    assets: (editor.assets ?? []).map(asset => ({ ...asset, src: writingMediaUrl(asset.src) })),
  };
}

export const writingMediaUrl = (path: string): string => path.startsWith("/v1/") ? `${ORCHESTRATOR_URL.replace(/\/$/, "")}${path}` : path;

export function saveWritingSnapshot(workId: string, draft: WritingDraft, claims: WritingClaim[], requestId: string, baseRevisionId: string | null) {
  return privateRequest<WritingRevision>(`/works/${encodeURIComponent(workId)}/drafts`, {
    request_id: requestId, base_revision_id: baseRevisionId,
    title: draft.title, summary: draft.summary, body: draft.body, claims,
    presentation: draft.presentation ?? emptyPresentation(),
    assets: (draft.assets ?? []).map(({ path, data_base64, source_revision_id }) => (
      data_base64 !== undefined ? { path, data_base64 } : { path, source_revision_id }
    )),
  });
}

export async function releaseSavedWriting(workId: string, revisionId: string): Promise<WritingRelease> {
  const release = await privateRequest<WritingRelease>(`/works/${encodeURIComponent(workId)}/releases`, { revision_id: revisionId, visibility: "public" });
  if (release.release_status !== "released") throw new Error("The saved revision has not been published.");
  return release;
}

export const fetchWritingReleases = (workId: string, signal?: AbortSignal) =>
  privateRequest<WritingRelease[]>(`/works/${encodeURIComponent(workId)}/releases`, undefined, signal);

export const withdrawWritingRelease = (releaseId: string, reason: string) =>
  privateRequest<WritingRelease>(`/releases/${encodeURIComponent(releaseId)}/withdraw`, { reason });

const liveCatalog = async (includeWithdrawn: boolean, signal?: AbortSignal) =>
  json<ReleasedWriting[]>(await fetch(`${base}/delivery/catalog?space=${encodeURIComponent(space)}${includeWithdrawn ? "&include_withdrawn=true" : ""}`, { signal, cache: "no-store" }));

export async function fetchReleasedWriting(signal?: AbortSignal, includeWithdrawn = false): Promise<ReleasedWriting[]> {
  const entries = await liveOrStored(live => liveCatalog(includeWithdrawn, live), () => storedCopy<ReleasedWriting[]>("writing.json", signal), signal);
  return entries.filter((entry) => entry.kind === "essay" && (includeWithdrawn || !entry.withdrawn_at)).map(entry => ({
    ...entry, cover: entry.cover ? { ...entry.cover, src: writingMediaUrl(entry.cover.src) } : null,
  }));
}

/** Where a piece is read. `reference` is its readable address, or its id while it has none. */
export const writingRoute = (reference: string, version?: number) => `/writing/${encodeURIComponent(reference)}${version ? `/releases/${version}` : ""}`;

export interface WritingAddress { address: string | null; former: string[] }
const addressPath = (workId: string) => `/works/${encodeURIComponent(workId)}/address`;
export const fetchWritingAddress = (workId: string, signal?: AbortSignal) => privateRequest<WritingAddress>(addressPath(workId), undefined, signal);
export const chooseWritingAddress = async (workId: string, address: string) => json<WritingAddress>(await authedFetch(`${base}${addressPath(workId)}`, { sessionOnly: true, method: "PUT", json: { address } }));
/** The picture a shared link shows when a release has no artwork of its own. */
export const writingCardUrl = (workId: string, version: number) => `${base}/delivery/works/${encodeURIComponent(workId)}/releases/${version}/card.png`;

type ReleasedPiece = { delivery: WritingDelivery; body: string };

async function livePiece(workId: string, version?: number, signal?: AbortSignal): Promise<ReleasedPiece> {
  const path = `/delivery/works/${encodeURIComponent(workId)}${version ? `/releases/${version}` : ""}`;
  const delivery = await json<WritingDelivery>(await fetch(`${base}${path}`, { signal, cache: "no-store" }));
  if (delivery.withdrawn) return { delivery, body: "" };
  if (!delivery.body_ref || !delivery.manifest) throw new Error("The release is incomplete.");
  const body = await fetch(`${base}/delivery/body/${delivery.body_ref.split("/").map(encodeURIComponent).join("/")}`, { signal });
  if (!body.ok) throw new Error("The released text could not be loaded.");
  return { delivery, body: await body.text() };
}

/** The same piece as the last build stored it, found by its id or by any address it has had. */
async function storedPiece(reference: string, version?: number, signal?: AbortSignal): Promise<ReleasedPiece> {
  const entry = (await storedCopy<ReleasedWriting[]>("writing.json", signal))
    .find(item => item.work_id === reference || item.address === reference || item.former_addresses?.includes(reference));
  if (!entry) throw new Error("No copy is stored.");
  if (entry.withdrawn_at) return { delivery: { withdrawn: true, title: entry.title, reason: entry.withdrawal_reason ?? undefined }, body: "" };
  return storedCopy<ReleasedPiece>(`writing/${encodeURIComponent(entry.work_id)}-${version ?? entry.release_number}.json`, signal);
}

export async function fetchWritingDelivery(workId: string, version?: number, signal?: AbortSignal): Promise<ReleasedPiece> {
  const { delivery, body } = await liveOrStored(live => livePiece(workId, version, live), () => storedPiece(workId, version, signal), signal);
  if (delivery.manifest?.assets) delivery.manifest.assets = delivery.manifest.assets.map(asset => ({ ...asset, src: writingMediaUrl(asset.src) }));
  return { delivery, body };
}
