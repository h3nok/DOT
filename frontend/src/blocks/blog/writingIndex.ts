import AMM from "../../content/amm.json";
import { essayRoute, fetchEssayIndex, ESSAY_FORMAT_LABELS, type EssayCover, type EssayFormat } from "../../content/essays/essays";
import { fetchReleasedWriting } from "../../services/OrchestratorWritingService";
import { isManagedChapter, publicationRoute, replacesEssay } from "../publication/writing/publicationBridge";

/** One piece of the author's released writing, wherever it was published from. */
export interface WritingEntry {
  /** `essay:<slug>` for repository essays, `writing:<work id>` for Studio releases. */
  key: string;
  title: string;
  summary: string;
  /** YYYY-MM-DD */
  date: string;
  /** The full release time of a Studio piece, so pieces released on one day keep their order. */
  releasedAt?: string;
  href: string;
  note: string | null;
  cover?: EssayCover;
  /** The series name, or the format's label when the piece has no series. */
  label: string;
  format: EssayFormat;
  /** Managed book chapters belong to the book shelf and never lead automatically as "Latest". */
  isChapter?: boolean;
}

export interface WritingIndex { entries: WritingEntry[]; unavailable: string[] }

/**
 * Newest first by release time: a Studio piece's full timestamp, an essay's date. A date sorts
 * before any time on that day, so a piece released later that day leads (ADR-0063).
 */
export const newestFirst = (first: WritingEntry, second: WritingEntry) =>
  (second.releasedAt ?? second.date).localeCompare(first.releasedAt ?? first.date);

/** The format as a reader says it inside a sentence: "letter", "case study". */
export const formatWord = (entry: WritingEntry) => ESSAY_FORMAT_LABELS[entry.format].toLowerCase();

/**
 * Essays released as files and writing released from the Studio, newest first (L2, L3): the
 * order is the date, never a measure of attention. A Studio release of a managed essay replaces
 * the file, and withdrawn pieces are left out.
 */
export async function fetchWritingIndex(signal?: AbortSignal): Promise<WritingIndex> {
  const [essays, writing] = await Promise.allSettled([fetchEssayIndex(signal), fetchReleasedWriting(signal, true)]);
  const entries: WritingEntry[] = [];
  const unavailable: string[] = [];
  if (essays.status === "fulfilled") {
    entries.push(...essays.value
      .filter(essay => writing.status !== "fulfilled" || !writing.value.some(entry => replacesEssay(entry, essay.slug)))
      .map(essay => ({
        key: `essay:${essay.slug}`,
        title: essay.title,
        summary: essay.summary,
        date: essay.published,
        href: essayRoute(essay.slug),
        note: `${essay.readingMinutes} min read`,
        cover: essay.cover,
        label: essay.series ?? ESSAY_FORMAT_LABELS[essay.format ?? "essay"],
        format: essay.format ?? "essay",
        isChapter: isManagedChapter(essay.slug),
      })));
  } else unavailable.push("essays");
  if (writing.status === "fulfilled") {
    entries.push(...writing.value.filter(entry => !entry.withdrawn_at).map(entry => ({
      key: `writing:${entry.work_id}`,
      title: entry.title,
      summary: entry.summary ?? "",
      date: entry.released_at.slice(0, 10),
      releasedAt: entry.released_at,
      href: publicationRoute(entry),
      cover: entry.cover ?? undefined,
      label: entry.presentation?.series || ESSAY_FORMAT_LABELS[entry.presentation?.format ?? "essay"],
      format: entry.presentation?.format ?? "essay",
      note: entry.release_number > 1 ? `Version ${entry.release_number}` : null,
      isChapter: isManagedChapter(entry.work_slug),
    })));
  } else unavailable.push("writing released from the Studio");
  entries.sort(newestFirst);
  return { entries, unavailable };
}

/** The steward can feature one release on each home page. An empty value selects by date. */
export const FEATURED_WRITING_KEYS = {
  home: "site.home.featured-writing",
  amm: "site.amm.featured-writing",
} as const;

export type WritingFeatureSurface = keyof typeof FEATURED_WRITING_KEYS;

/**
 * What each home page can lead with. DOT's draws on everything. AMM's draws on its own series and
 * on writing that names no series, so a new letter is never missing from it for want of a label;
 * a piece that names another series stays with that series (ADR-0067).
 */
export const writingFor = (surface: WritingFeatureSurface, entries: WritingEntry[]) => surface === "amm"
  ? entries.filter(entry => entry.label === AMM.series || entry.label === ESSAY_FORMAT_LABELS[entry.format])
  : entries;

/**
 * The author's pick while it is still released; otherwise the newest standalone piece
 * (excluding managed book chapters, which belong to the book rather than "Latest").
 * With a source unreachable (`complete` false) the newest cannot be known, so only a pick
 * that is present is offered: nothing is called "latest" on partial evidence.
 */
export function featuredWriting(entries: WritingEntry[], pick: string, complete = true): { entry: WritingEntry; pinned: boolean } | null {
  const chosen = pick ? entries.find(entry => entry.key === pick) : undefined;
  if (chosen) return { entry: chosen, pinned: true };
  if (!complete) return null;
  const latestStandalone = entries.find(entry => !entry.isChapter);
  return latestStandalone ? { entry: latestStandalone, pinned: false } : null;
}
