import type { WritingClaim } from "../../../services/OrchestratorWritingService";

export interface DraftRecoverySnapshot {
  key: string;
  title: string;
  summary: string;
  body: string;
  claims?: WritingClaim[];
  savedAt: string;
  baseRevisionId: string | null;
}

const PREFIX = "dot:studio:draft-recovery:v1:";
const MAX_ENTRIES = 10;
const NEW_PIECE = "writing:new:";
/** Every new piece once shared this key, so the next one replaced it. Still read, no longer written. */
const EARLIER_NEW_PIECE = "writing:unsaved";

function storage(): Storage | null {
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function fullKey(key: string): string {
  return `${PREFIX}${key}`;
}

function pruneOldSnapshots(store: Storage) {
  try {
    const entries: { storageKey: string; savedAt: number }[] = [];
    for (let i = 0; i < store.length; i += 1) {
      const k = store.key(i);
      if (!k || !k.startsWith(PREFIX)) continue;
      const raw = store.getItem(k);
      let ts = 0;
      if (raw) {
        try {
          const parsed = JSON.parse(raw) as Partial<DraftRecoverySnapshot>;
          ts = parsed.savedAt ? Date.parse(parsed.savedAt) || 0 : 0;
        } catch {
          ts = 0;
        }
      }
      entries.push({ storageKey: k, savedAt: ts });
    }
    if (entries.length <= MAX_ENTRIES) return;
    entries.sort((a, b) => a.savedAt - b.savedAt);
    const excess = entries.length - MAX_ENTRIES;
    for (let i = 0; i < excess; i += 1) {
      store.removeItem(entries[i].storageKey);
    }
  } catch {
    // Best-effort storage eviction.
  }
}

export function writeDraftRecovery(
  key: string,
  payload: { title: string; summary?: string; body: string; claims?: WritingClaim[]; baseRevisionId?: string | null },
): void {
  const store = storage();
  if (!store || !key) return;
  const snapshot: DraftRecoverySnapshot = {
    key,
    title: payload.title,
    summary: payload.summary ?? "",
    body: payload.body,
    ...(payload.claims ? { claims: payload.claims } : {}),
    savedAt: new Date().toISOString(),
    baseRevisionId: payload.baseRevisionId ?? null,
  };
  try {
    store.setItem(fullKey(key), JSON.stringify(snapshot));
    pruneOldSnapshots(store);
  } catch {
    // Ignore quota or privacy-mode storage errors silently.
  }
}

export function readDraftRecovery(key: string): DraftRecoverySnapshot | null {
  const store = storage();
  if (!store || !key) return null;
  try {
    const raw = store.getItem(fullKey(key));
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<DraftRecoverySnapshot>;
    if (typeof parsed.body !== "string" || typeof parsed.title !== "string") return null;
    return {
      key,
      title: parsed.title,
      summary: typeof parsed.summary === "string" ? parsed.summary : "",
      body: parsed.body,
      ...(Array.isArray(parsed.claims) ? { claims: parsed.claims } : {}),
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : "",
      baseRevisionId: typeof parsed.baseRevisionId === "string" ? parsed.baseRevisionId : null,
    };
  } catch {
    return null;
  }
}

/** A key of its own for each piece not yet saved, so starting another never writes over it. */
export const newPieceKey = (): string => `${NEW_PIECE}${crypto.randomUUID()}`;

/** The most recent piece that was written here and never saved, other than the one being written. */
export function latestUnsavedPiece(except: string): DraftRecoverySnapshot | null {
  const store = storage();
  if (!store) return null;
  try {
    return Array.from({ length: store.length }, (_, index) => store.key(index) ?? "")
      .filter(name => name.startsWith(fullKey(NEW_PIECE)) || name === fullKey(EARLIER_NEW_PIECE))
      .map(name => name.slice(PREFIX.length))
      .filter(key => key !== except)
      .map(readDraftRecovery)
      .filter((snapshot): snapshot is DraftRecoverySnapshot => hasRecoverableDiff(snapshot, { title: "", body: "" }))
      .sort((first, second) => second.savedAt.localeCompare(first.savedAt))[0] ?? null;
  } catch {
    return null;
  }
}

export function clearDraftRecovery(key: string): void {
  const store = storage();
  if (!store || !key) return;
  try {
    store.removeItem(fullKey(key));
  } catch {
    // Ignore storage access errors.
  }
}

export function hasRecoverableDiff(
  snapshot: DraftRecoverySnapshot | null,
  current: { title: string; summary?: string; body: string },
): boolean {
  if (!snapshot) return false;
  if (!snapshot.title.trim() && !snapshot.body.trim()) return false;
  return (
    snapshot.title !== current.title ||
    snapshot.summary !== (current.summary ?? "") ||
    snapshot.body !== current.body
  );
}
