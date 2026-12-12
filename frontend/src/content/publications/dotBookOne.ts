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
import { liveBookManifest } from "./bookLiveEdition.js";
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
}

export interface DotBookOneManifest {
  schema_version: "publication.release.v2";
  generated_at: string;
  source: {
    format: "docx" | "studio";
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
  /** Present when the live edition is a Studio release over a sealed edition (ADR-0062). */
  delivery?: {
    source: "studio";
    base_edition: number;
    studio_release: number;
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

const publicAssetUrl = (path: string) => {
  if (!path || path.startsWith("/") || path.includes("\\") || path.split("/").some(part => part === "." || part === "..")) {
    throw new Error("The book contains an invalid asset path.");
  }
  const base = import.meta.env.BASE_URL.endsWith("/")
    ? import.meta.env.BASE_URL
    : `${import.meta.env.BASE_URL}/`;
  return `${base}${DOT_BOOK_ONE_ASSET_ROOT}/${path}`.replace(/\/{2,}/g, "/");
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
 * The newest edition: a Studio release when one is newer than the sealed
 * edition, otherwise the sealed edition. Any failure reaching the orchestrator
 * resolves to the sealed edition, so the book cannot go blank.
 */
export async function fetchDotBookOneManifest(
  signal?: AbortSignal,
): Promise<DotBookOneManifest> {
  const [sealed, delivery] = await Promise.all([
    fetchSealedBookOneManifest(signal),
    ORCHESTRATOR_URL
      ? fetchPublicDeliveryManifest(DOT_BOOK_ONE_OWNER, DOT_BOOK_ONE_SLUG, { signal }).catch(() => null)
      : Promise.resolve(null),
  ]);
  return liveBookManifest(sealed, delivery) ?? sealed;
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
  const response = await fetch(publicAssetUrl(section.content_path), {
    cache: "no-store",
    signal,
  });
  if (!response.ok) {
    throw new Error(`Book section request failed: ${response.status}`);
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
