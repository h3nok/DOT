/**
 * Private dictation on the author's own orchestrator. Audio goes to this
 * service only, is transcribed in memory, and is never stored.
 */

import { authedFetch } from "./orchestratorHttp";
import { ORCHESTRATOR_URL } from "./OrchestratorPublicationService";

export interface DictationStatus {
  local: boolean;
  engine: string | null;
  model: string | null;
  max_seconds: number;
  max_bytes: number;
}

const url = (path: string) => `${ORCHESTRATOR_URL.replace(/\/$/, "")}${path}`;

async function failure(response: Response, fallback: string): Promise<Error> {
  const payload = await response.json().catch(() => null) as { detail?: unknown } | null;
  return new Error(typeof payload?.detail === "string" ? payload.detail : fallback);
}

/** Never throws: an unreachable orchestrator simply has no local engine. */
export async function fetchDictationStatus(signal?: AbortSignal): Promise<DictationStatus | null> {
  if (!ORCHESTRATOR_URL) return null;
  try {
    const response = await authedFetch(url("/v1/dictation/status"), { signal });
    return response.ok ? (await response.json()) as DictationStatus : null;
  } catch {
    return null;
  }
}

export async function transcribeDictation(
  audio: Blob,
  options: { language?: string; prompt?: string; signal?: AbortSignal } = {},
): Promise<string> {
  const query = new URLSearchParams();
  if (options.language) query.set("language", options.language);
  if (options.prompt) query.set("prompt", options.prompt.slice(0, 400));
  const suffix = query.size ? `?${query}` : "";
  const response = await authedFetch(url(`/v1/dictation/transcribe${suffix}`), {
    method: "POST",
    blob: audio,
    contentType: audio.type.split(";")[0] || "audio/webm",
    signal: options.signal,
  });
  if (!response.ok) throw await failure(response, "The recording could not be transcribed.");
  const payload = await response.json() as { text?: unknown };
  return typeof payload.text === "string" ? payload.text : "";
}
