import { useCallback, useEffect, useState } from "react";

export interface ShelfItem {
  path: string;
  title: string;
  savedAt: string;
}

export const READING_SHELF_KEY = "dot.reading-shelf.v1";
const SHELF_EVENT = "dot:reading-shelf-change";
const MAX_ITEMS = 50;

export function toShelfPath(address: string): string {
  try {
    const parsed = new URL(address, "https://dotheory.org");
    const clean = parsed.pathname.replace(/\/+$/, "") || "/";
    return `${clean}${parsed.search}`;
  } catch {
    const trimmed = address.trim();
    if (!trimmed.startsWith("/")) return `/${trimmed}`;
    return trimmed.replace(/\/+$/, "") || "/";
  }
}

export function readShelf(): ShelfItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(READING_SHELF_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ShelfItem =>
        Boolean(item && typeof item === "object" && typeof (item as ShelfItem).path === "string" && typeof (item as ShelfItem).title === "string"),
    );
  } catch {
    return [];
  }
}

function writeShelf(items: ShelfItem[]): void {
  if (typeof window === "undefined") return;
  try {
    if (items.length === 0) window.localStorage.removeItem(READING_SHELF_KEY);
    else window.localStorage.setItem(READING_SHELF_KEY, JSON.stringify(items.slice(0, MAX_ITEMS)));
    window.dispatchEvent(new Event(SHELF_EVENT));
  } catch {
    // Private browsing or blocked storage degrades quietly without interrupting reading.
  }
}

export function toggleShelfItem(input: { url: string; title: string }): boolean {
  const path = toShelfPath(input.url);
  const current = readShelf();
  const exists = current.some((item) => item.path === path);
  if (exists) {
    writeShelf(current.filter((item) => item.path !== path));
    return false;
  }
  writeShelf([{ path, title: input.title.trim() || path, savedAt: new Date().toISOString() }, ...current]);
  return true;
}

export function removeShelfItem(path: string): void {
  writeShelf(readShelf().filter((item) => item.path !== path));
}

export function clearShelf(): void {
  writeShelf([]);
}

export function useReadingShelf() {
  const [items, setItems] = useState<ShelfItem[]>(readShelf);

  useEffect(() => {
    const sync = () => setItems(readShelf());
    window.addEventListener(SHELF_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(SHELF_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const isSaved = useCallback((url: string) => {
    const path = toShelfPath(url);
    return items.some((item) => item.path === path);
  }, [items]);

  const toggle = useCallback((input: { url: string; title: string }) => {
    const next = toggleShelfItem(input);
    setItems(readShelf());
    return next;
  }, []);

  const remove = useCallback((path: string) => {
    removeShelfItem(path);
    setItems(readShelf());
  }, []);

  const clear = useCallback(() => {
    clearShelf();
    setItems([]);
  }, []);

  return { items, isSaved, toggle, remove, clear };
}
