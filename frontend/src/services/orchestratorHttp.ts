/**
 * The orchestrator's authenticated fetch.
 *
 * Identity travels in the session cookie, so every call must send credentials.
 * `X-Owner-Id` is the orchestrator's `local_header` development adapter — the
 * server refuses to boot with that mode in production/staging, and a production
 * build must never assert whose data it is asking for.
 */

const DEV_OWNER_ID: string =
  import.meta.env.VITE_ORCHESTRATOR_OWNER_ID ||
  import.meta.env.VITE_PROFILE_DELIVERY_OWNER_ID ||
  "henok";

export interface AuthedInit extends Omit<RequestInit, "body"> {
  /** Development-only owner assertion. Ignored in production builds. */
  ownerId?: string;
  /** Use the signed session cookie in development instead of asserting a dev owner. */
  sessionOnly?: boolean;
  /** Serialized as a JSON body with the matching content type. */
  json?: unknown;
  /** Sent as a UTF-8 text body. Mutually exclusive with `json`. */
  text?: string;
  /** Sent as-is with `contentType` (e.g. recorded audio). Mutually exclusive with `json` and `text`. */
  blob?: Blob;
  contentType?: string;
  idempotencyKey?: string;
}

export function authedFetch(url: string, init: AuthedInit = {}): Promise<Response> {
  const {
    ownerId,
    sessionOnly = false,
    json,
    text,
    blob,
    contentType,
    idempotencyKey,
    headers,
    ...rest
  } = init;

  if ([json, text, blob].filter((body) => body !== undefined).length > 1) {
    throw new Error("An orchestrator request carries one body: JSON, text, or a blob.");
  }

  const merged: Record<string, string> = {
    ...(headers as Record<string, string> | undefined),
  };
  if (import.meta.env.DEV && !sessionOnly) merged["X-Owner-Id"] = ownerId ?? DEV_OWNER_ID;
  if (json !== undefined) merged["Content-Type"] = "application/json";
  if (text !== undefined) merged["Content-Type"] = contentType ?? "text/plain; charset=utf-8";
  if (blob !== undefined) merged["Content-Type"] = contentType ?? (blob.type || "application/octet-stream");
  if (idempotencyKey) merged["Idempotency-Key"] = idempotencyKey;

  return fetch(url, {
    cache: "no-store",
    ...rest,
    credentials: "include",
    headers: merged,
    body: json !== undefined ? JSON.stringify(json) : (text ?? blob),
  });
}
