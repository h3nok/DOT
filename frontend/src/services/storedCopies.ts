/**
 * The site keeps a copy of everything it publishes (ADR-0068).
 *
 * Each build stores the released writing, its pictures and the published page copy beside the
 * pages. Readers are given the service's answer first, because it is the newest; when the service
 * is slow, unreachable or turning requests away, they are given the stored copy instead of an error.
 */

/** How long a reader waits for the newest version before the stored one is shown. */
export const LIVE_WAIT_MS = 6000;

export class RequestError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = "RequestError";
  }
}

/** An answer about the thing itself ("there is no such piece") is not a failure to look behind. */
const isAnswer = (reason: unknown) => reason instanceof RequestError && reason.status >= 400 && reason.status < 500 && reason.status !== 408 && reason.status !== 429;

export async function storedCopy<T>(name: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(`/stored/${name}`, { signal });
  if (!response.ok) throw new RequestError("No copy is stored.", response.status);
  return response.json() as Promise<T>;
}

export async function liveOrStored<T>(live: (signal: AbortSignal) => Promise<T>, stored: () => Promise<T>, signal?: AbortSignal): Promise<T> {
  const attempt = new AbortController();
  const stop = () => attempt.abort();
  signal?.addEventListener("abort", stop, { once: true });
  if (signal?.aborted) stop();
  const timer = setTimeout(stop, LIVE_WAIT_MS);
  try {
    return await live(attempt.signal);
  } catch (reason) {
    if (signal?.aborted || isAnswer(reason)) throw reason;
    return await stored().catch(() => { throw reason; });
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", stop);
  }
}
