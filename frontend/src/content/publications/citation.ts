import {
  DOT_BOOK_ONE_ROUTE,
  type BookReleaseSection,
  type DotBookOneManifest,
} from "./dotBookOne";

import { pageUrl } from "../pageUrl";

/**
 * A citation for a book that ships new versions.
 *
 * The reader is regenerated from the manuscript on every release, so a
 * reference that names only the title points at prose that can move under the
 * person who quoted it. Every citation this module produces carries the
 * edition and version it was taken from, and a URL that resolves to the same
 * passage in that edition.
 */

/** "Henok Ghebrechristos" -> { family: "Ghebrechristos", given: ["Henok"] } */
function parseName(author: string): { family: string; given: string[] } {
  const parts = author.trim().split(/\s+/);
  const family = parts.length > 1 ? parts[parts.length - 1] : parts[0];
  return { family, given: parts.slice(0, -1) };
}

function initials(given: string[]): string {
  return given.map((name) => `${name.charAt(0).toUpperCase()}.`).join(" ");
}

function releaseYear(manifest: DotBookOneManifest): string {
  const date = manifest.release.published_at ?? manifest.release.updated_at;
  return date.slice(0, 4);
}

function editionLabel(manifest: DotBookOneManifest): string {
  return `${manifest.release.label}, version ${manifest.release.version}`;
}

function isoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

export function citationUrl(section: BookReleaseSection | null): string {
  return pageUrl(section ? `${DOT_BOOK_ONE_ROUTE}/${section.slug}` : DOT_BOOK_ONE_ROUTE);
}

/** An author–date reference, for pasting into prose or a bibliography. */
export function formatReference(
  manifest: DotBookOneManifest,
  section: BookReleaseSection | null,
): string {
  const { family, given } = parseName(manifest.project.author);
  const author = given.length > 0 ? `${family}, ${initials(given)}` : family;
  const work = section
    ? `${section.title}. In ${manifest.project.title}`
    : manifest.project.title;

  return [
    `${author} (${releaseYear(manifest)}).`,
    `${work} (${editionLabel(manifest)}).`,
    `${manifest.project.series_title}.`,
    citationUrl(section),
  ].join(" ");
}

export function formatBibTeX(
  manifest: DotBookOneManifest,
  section: BookReleaseSection | null,
  accessed: Date = new Date(),
): string {
  const { family, given } = parseName(manifest.project.author);
  const year = releaseYear(manifest);
  const key = `${family.toLowerCase()}${year}${section ? section.slug.replaceAll("-", "") : "dot"}`;
  const fields: Array<[string, string]> = [
    ["author", given.length > 0 ? `${family}, ${given.join(" ")}` : family],
    ["title", section ? section.title : manifest.project.title],
  ];
  if (section) fields.push(["booktitle", manifest.project.title]);
  fields.push(
    ["series", manifest.project.series_title],
    ["edition", editionLabel(manifest)],
    ["year", year],
    ["url", citationUrl(section)],
    ["urldate", isoDate(accessed)],
  );

  const width = Math.max(...fields.map(([name]) => name.length));
  const body = fields
    .map(([name, value]) => `  ${name.padEnd(width)} = {${value}},`)
    .join("\n");

  return `@${section ? "inbook" : "book"}{${key},\n${body}\n}`;
}

export interface WorkCitationInput {
  author: string;
  title: string;
  url: string;
  published?: string | null;
  updated?: string | null;
  series?: string | null;
  version?: number | null;
  kindLabel?: string | null;
}

function workYear(published?: string | null, updated?: string | null): string {
  const candidate = published || updated || "";
  return /^\d{4}/.test(candidate) ? candidate.slice(0, 4) : String(new Date().getUTCFullYear());
}

function slugKey(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24) || "work";
}

/** Author-date reference for an essay, Studio release, AMM chapter, or DOT concept. */
export function formatWorkReference(work: WorkCitationInput): string {
  const { family, given } = parseName(work.author);
  const authorLabel = given.length > 0 ? `${family}, ${initials(given)}` : family;
  const year = workYear(work.published, work.updated);
  const qualifiers = [
    work.kindLabel || undefined,
    work.version && work.version > 0 ? `v${work.version}` : undefined,
  ].filter(Boolean);
  const titlePart = qualifiers.length > 0 ? `${work.title} (${qualifiers.join(", ")})` : work.title;
  const container = work.series?.trim() ? `${work.series.trim()}.` : "";
  return [`${authorLabel} (${year}).`, `${titlePart}.`, container, work.url]
    .filter(Boolean)
    .join(" ");
}

/** BibTeX entry for an essay, Studio release, AMM chapter, or DOT concept. */
export function formatWorkBibTeX(work: WorkCitationInput, accessed: Date = new Date()): string {
  const { family, given } = parseName(work.author);
  const year = workYear(work.published, work.updated);
  const key = `${family.toLowerCase()}${year}${slugKey(work.title)}`;
  const noteParts = [
    work.series?.trim() || undefined,
    work.kindLabel || undefined,
    work.version && work.version > 0 ? `Release v${work.version}` : undefined,
  ].filter(Boolean);
  const fields: Array<[string, string]> = [
    ["author", given.length > 0 ? `${family}, ${given.join(" ")}` : family],
    ["title", work.title],
    ["year", year],
  ];
  if (noteParts.length > 0) fields.push(["note", noteParts.join(", ")]);
  fields.push(["url", work.url], ["urldate", isoDate(accessed)]);

  const width = Math.max(...fields.map(([name]) => name.length));
  const body = fields
    .map(([name, value]) => `  ${name.padEnd(width)} = {${value}},`)
    .join("\n");
  return `@misc{${key},\n${body}\n}`;
}
