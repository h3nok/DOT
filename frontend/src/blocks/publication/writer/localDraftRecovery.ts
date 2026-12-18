export interface DraftRecoverySnapshot {
  key: string;
  title: string;
  summary: string;
  body: string;
  savedAt: string;
  baseRevisionId: string | null;
}

const PREFIX = "dot:studio:draft-recovery:v1:";
const MAX_ENTRIES = 10;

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
  payload: { title: string; summary?: string; body: string; baseRevisionId?: string | null },
): void {
  const store = storage();
  if (!store || !key) return;
  const snapshot: DraftRecoverySnapshot = {
    key,
    title: payload.title,
    summary: payload.summary ?? "",
    body: payload.body,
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
      savedAt: typeof parsed.savedAt === "string" ? parsed.savedAt : "",
      baseRevisionId: typeof parsed.baseRevisionId === "string" ? parsed.baseRevisionId : null,
    };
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
