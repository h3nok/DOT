import type {
  ReaderConceptDefinition,
  ReaderReference,
} from "../../attention-os/reader/readerTypes";
import type { BookFigureData } from "../../attention-os/reader/BookFigure";
import {
  fetchPublicDeliveryManifest,
  fetchSectionBody,
  ORCHESTRATOR_URL,
} from "../../services/OrchestratorPublicationService";
import { liveBookManifest, manuscriptBookManifest } from "./bookLiveEdition.js";
import { DOT_BOOK_ONE_ROUTE } from "./bookRoute.ts";

export interface BookIllustration extends BookFigureData {
  section?: string;
}

export interface BookCoverAsset {
  src: string;
  width: number;
  height: number;
  alt: string;
}

export type BookSectionKind =
  | "preface"
  | "chapter"
  | "coda"
  | "appendix"
  | "glossary"
  | "references";

export interface BookReleaseSection {
  id: string;
  order: number;
  slug: string;
  kind: BookSectionKind;
  number: number | null;
  title: string;
  subtitle: string | null;
  part: string;
  content_path: string;
  word_count: number;
  /** Core reading time; depth passages are folded and excluded (ADR-0036). */
  reading_time_minutes: number;
  /** Complete Edition releases: words outside depth passages. */
  core_word_count?: number;
  /** Complete Edition releases: passages folded behind a disclosure. */
  depth_passages?: number;
  /** Complete Edition releases: reading time with every passage opened. */
  complete_reading_time_minutes?: number;
  related_concepts: string[];
  /** Studio editions: the immutable release body this section is read from. */
  body_ref?: string;
  /** The built-in edition: the manuscript whose folder holds this section's text (ADR-0073). */
  manuscript?: string;
}

export interface DotBookOneManifest {
  schema_version: "publication.release.v2";
  generated_at: string;
  source: {
    format: "docx" | "studio" | "manuscript";
    name?: string;
    sha256?: string;
  };
  project: {
    id: string;
    owner_id: string;
    type: "book";
    series_title: string;
    title: string;
    subtitle: string;
    author: string;
    slug: string;
    visibility: "public";
  };
  release: {
    id: string;
    version: number;
    status: string;
    label: string;
    published_at: string | null;
    updated_at: string;
  };
  extent: {
    chapters: number;
    words: number;
    core_words?: number;
    depth_passages?: number;
    equations: number;
    references: number;
  };
  reader_contract: {
    finite: true;
    autoplay: false;
    /** Complete Edition releases fold depth passages until the reader opens them. */
    depth?: "folded-on-request";
    claim_levels: string[];
  };
  sections: BookReleaseSection[];
  /** Artwork belongs to this edition; older releases may omit it. */
  figures?: BookIllustration[];
  cover?: BookCoverAsset;
  artifacts?: {
    pdf?: string;
    pdf_sha256?: string;
    /** Set when the live edition is newer than the PDF, which holds this version. */
    pdf_edition?: number;
  };
  /**
   * Present when the edition is laid over a sealed one: a Studio release (ADR-0062)
   * or the manuscript the site ships with (ADR-0073).
   */
  delivery?: {
    source: "studio" | "manuscript";
    base_edition: number;
    studio_release?: number;
    manuscript?: string;
  };
}

export type BookReference = ReaderReference;
export type BookConceptDefinition = ReaderConceptDefinition;

export { DOT_BOOK_ONE_ROUTE };

/**
 * Book One is also a release in the generic publication reader
 * (`/read/:ownerId/:slug`). It has one public home — this route — and the
 * generic reader redirects here, so a shared link, a search result, and a
 * citation all name the same URL.
 */
export const DOT_BOOK_ONE_OWNER = "henok";
export const DOT_BOOK_ONE_SLUG = "digital-organism-theory";

const DOT_BOOK_ONE_ASSET_ROOT =
  `publications/${DOT_BOOK_ONE_OWNER}/${DOT_BOOK_ONE_SLUG}/v5`;

/** The manuscript for the next edition, kept beside the sealed editions for Studio to load (ADR-0073). */
const DOT_BOOK_ONE_MANUSCRIPT_ROOT =
  `publications/${DOT_BOOK_ONE_OWNER}/${DOT_BOOK_ONE_SLUG}/manuscript-6`;

const publicAssetUrl = (path: string, root: string = DOT_BOOK_ONE_ASSET_ROOT) => {
  if (!path || path.startsWith("/") || path.includes("\\") || path.split("/").some(part => part === "." || part === "..")) {
    throw new Error("The book contains an invalid asset path.");
  }
  const base = import.meta.env.BASE_URL.endsWith("/")
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;
  return `${base}${root}/${path}`.replace(/\/{2,}/g, "/");
};

export function bookFigureMap(
  manifest: Pick<DotBookOneManifest, "figures">,
  assetUrl: (path: string) => string = publicAssetUrl,
): Record<string, BookFigureData> {
  return Object.fromEntries((manifest.figures ?? []).map(figure => {
    const src = assetUrl(figure.src);
    return [src, { ...figure, src, mobileSrc: figure.mobileSrc ? assetUrl(figure.mobileSrc) : undefined }];
  }));
}

export function bookCoverAsset(
  manifest: Pick<DotBookOneManifest, "cover">,
  assetUrl: (path: string) => string = publicAssetUrl,
): BookCoverAsset | undefined {
  return manifest.cover ? { ...manifest.cover, src: assetUrl(manifest.cover.src) } : undefined;
}

export const DOT_BOOK_ONE_PDF_URL = publicAssetUrl(
  "digital-organism-theory-book-one.pdf",
);

async function readResponse<T>(response: Response): Promise<T> {
  if (!response.ok) {
    throw new Error(`Book release request failed: ${response.status}`);
  }
  return (await response.json()) as T;
}

/** The sealed edition shipped with the site. */
export async function fetchSealedBookOneManifest(
  signal?: AbortSignal,
): Promise<DotBookOneManifest> {
  const response = await fetch(publicAssetUrl("manifest.json"), {
    cache: "no-store",
    signal,
  });
  return readResponse<DotBookOneManifest>(response);
}

/**
 * The edition the site ships with: the author's manuscript over the sealed
 * edition when one is present (ADR-0073), otherwise the sealed edition. It is
 * what readers get without Studio, and what Studio starts from.
 */
export async function fetchBookOneBaseEdition(
  signal?: AbortSignal,
): Promise<DotBookOneManifest> {
  const [sealed, manuscript] = await Promise.all([
    fetchSealedBookOneManifest(signal),
    fetchBookOneManuscript(signal).catch(() => null),
  ]);
  return manuscriptBookManifest(sealed, manuscript) ?? sealed;
}

/**
 * The newest edition: a Studio release when one is newer than the edition the
 * site ships with, otherwise that edition. Any failure reaching the
 * orchestrator resolves to the shipped edition, so the book cannot go blank.
 */
export async function fetchDotBookOneManifest(
  signal?: AbortSignal,
): Promise<DotBookOneManifest> {
  const [base, delivery] = await Promise.all([
    fetchBookOneBaseEdition(signal),
    ORCHESTRATOR_URL
      ? fetchPublicDeliveryManifest(DOT_BOOK_ONE_OWNER, DOT_BOOK_ONE_SLUG, { signal }).catch(() => null)
      : Promise.resolve(null),
  ]);
  return liveBookManifest(base, delivery) ?? base;
}

/** Which version the downloadable PDF holds, when it differs from the live edition. */
export function bookPdfEdition(manifest: Pick<DotBookOneManifest, "artifacts" | "release">): number | null {
  const edition = manifest.artifacts?.pdf_edition;
  return edition && edition !== manifest.release.version ? edition : null;
}

export async function fetchDotBookOneSection(
  section: BookReleaseSection,
  signal?: AbortSignal,
): Promise<string> {
  if (section.body_ref) {
    const body = await fetchSectionBody(section.body_ref, signal);
    if (body === null) throw new Error("Book section request failed.");
    return body;
  }
  const response = await fetch(
    publicAssetUrl(section.content_path, section.manuscript ? DOT_BOOK_ONE_MANUSCRIPT_ROOT : DOT_BOOK_ONE_ASSET_ROOT),
    { cache: "no-store", signal },
  );
  if (!response.ok) {
    throw new Error(`Book section request failed: ${response.status}`);
  }
  return response.text();
}

/**
 * A manuscript the repository offers to Studio (ADR-0073). It is the author's
 * text for the next edition, not an edition: readers see it only after it has
 * been loaded into Studio and released.
 */
export interface BookOneManuscript {
  schema_version: "publication.manuscript.v1";
  id: string;
  edition: number;
  prepared_at: string;
  label: string;
  source?: { format?: string; name?: string };
  extent: DotBookOneManifest["extent"] & { figures?: number };
  reader_contract: DotBookOneManifest["reader_contract"];
  sections: BookReleaseSection[];
  /** The figures this text shows; their drawings are the sealed edition's. */
  figures?: BookIllustration[];
}

/** The manuscript shipped with the site, or null when there is none to load. */
export async function fetchBookOneManuscript(
  signal?: AbortSignal,
): Promise<BookOneManuscript | null> {
  const response = await fetch(publicAssetUrl("manifest.json", DOT_BOOK_ONE_MANUSCRIPT_ROOT), {
    cache: "no-store",
    signal,
  });
  if (!response.ok) return null;
  try {
    const manuscript = (await response.json()) as BookOneManuscript;
    return manuscript.schema_version === "publication.manuscript.v1" && Array.isArray(manuscript.sections)
      ? manuscript
      : null;
  } catch {
    // A missing file can come back as the app shell; that is not a manuscript.
    return null;
  }
}

export async function fetchBookOneManuscriptSection(
  section: Pick<BookReleaseSection, "content_path">,
  signal?: AbortSignal,
): Promise<string> {
  const response = await fetch(publicAssetUrl(section.content_path, DOT_BOOK_ONE_MANUSCRIPT_ROOT), {
    cache: "no-store",
    signal,
  });
  if (!response.ok) {
    throw new Error(`Manuscript section request failed: ${response.status}`);
  }
  return response.text();
}

/** Split the released notes section without weakening its original citation text. */
export function parseBookReferences(markdown: string): Map<number, BookReference> {
  const headings = Array.from(markdown.matchAll(/^### Reference (\d+)\s*$/gm));
  const references = new Map<number, BookReference>();

  headings.forEach((heading, index) => {
    if (heading.index === undefined) return;
    const number = Number(heading[1]);
    const start = heading.index + heading[0].length;
    const end = headings[index + 1]?.index ?? markdown.length;
    references.set(number, {
      number,
      markdown: markdown.slice(start, end).trim(),
    });
  });

  return references;
}

export function bookSectionRoute(section: BookReleaseSection): string {
  return `${DOT_BOOK_ONE_ROUTE}/${section.slug}`;
}

export function groupBookSectionsByPart(
  sections: BookReleaseSection[],
): Array<{ part: string; sections: BookReleaseSection[] }> {
  const groups = new Map<string, BookReleaseSection[]>();
  for (const section of sections) {
    const entries = groups.get(section.part) ?? [];
    entries.push(section);
    groups.set(section.part, entries);
  }
  return Array.from(groups, ([part, groupedSections]) => ({
    part,
    sections: groupedSections,
  }));
}
