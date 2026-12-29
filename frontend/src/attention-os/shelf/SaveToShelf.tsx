import { Bookmark, BookmarkCheck } from "lucide-react";
import { useSharedPiece, type Shared } from "../share/shared";
import { useReadingShelf } from "./readingShelf";
import "./shelf.css";

/**
 * One quiet bookmark beside Share: lets a reader hold a piece on their own
 * device to return to later, with zero counters, accounts, or server tracking (L5, L7, L9).
 */
export function SaveToShelf({ piece }: { piece?: Pick<Shared, "url" | "title"> }) {
  const around = useSharedPiece();
  const target = piece ?? around;
  const { isSaved, toggle } = useReadingShelf();
  if (!target) return null;
  const saved = isSaved(target.url);
  return (
    <button
      type="button"
      className="shelf-trigger"
      aria-pressed={saved}
      aria-label={saved ? `Saved to reading list: ${target.title}` : `Save to reading list: ${target.title}`}
      onClick={() => toggle({ url: target.url, title: target.title })}
    >
      {saved ? <BookmarkCheck aria-hidden="true" /> : <Bookmark aria-hidden="true" />}
      <span>{saved ? "Saved" : "Save"}</span>
    </button>
  );
}
