import { WITHDRAWN_SECTION } from "../../../content/publications/bookLiveEdition.js";
import {
  DOT_BOOK_ONE_SLUG,
  fetchBookOneBaseEdition,
  fetchBookOneManuscriptSection,
  fetchDotBookOneSection,
  type BookOneManuscript,
  type DotBookOneManifest,
} from "../../../content/publications/dotBookOne";
import {
  createPublicationProject,
  createPublicationSection,
  fetchPublicationProjects,
  fetchPublicationSections,
  setPublicationSectionBody,
  updatePublicationProject,
  updatePublicationSection,
  type PublicationProjectRead,
  type PublicationSectionRead,
} from "../../../services/OrchestratorPublicationService";

export const isBookOneProject = (project: Pick<PublicationProjectRead, "slug" | "type">) =>
  project.type === "book" && project.slug === DOT_BOOK_ONE_SLUG;

export function findBookOneProject(projects: PublicationProjectRead[]): PublicationProjectRead | undefined {
  return projects.find(isBookOneProject);
}

/**
 * The sealed edition's sections that Studio does not yet hold with a body.
 * Completeness is measured against the sealed edition, not against what Studio
 * already has: an import that stopped after the preface must still say so.
 */
export function missingBookOneSections(
  manifest: Pick<DotBookOneManifest, "sections">,
  sections: Pick<PublicationSectionRead, "body_ref" | "meta">[],
): DotBookOneManifest["sections"] {
  const held = new Set(sections.filter(section => section.body_ref).map(section => section.meta?.slug));
  return manifest.sections.filter(section => !held.has(section.slug));
}

export interface BookImportProgress {
  done: number;
  total: number;
  title: string;
}

function projectMeta(manifest: DotBookOneManifest) {
  return {
    series_title: manifest.project.series_title,
    subtitle: manifest.project.subtitle,
    author: manifest.project.author,
    label: manifest.release.label,
    // Marks this project as Book One's manuscript; live editions number from here (ADR-0062).
    base_edition: manifest.release.version,
    source: { format: "release", edition: manifest.release.id },
    reader_contract: manifest.reader_contract,
    // A project opened from the shipped manuscript already follows it (ADR-0073).
    ...(manifest.delivery?.source === "manuscript" && manifest.delivery.manuscript
      ? { manuscript: { id: manifest.delivery.manuscript, edition: manifest.release.version, loaded_at: new Date().toISOString() } }
      : {}),
  };
}

/**
 * Open the edition the site ships with as Book One's Studio manuscript. Safe to repeat:
 * an interrupted import resumes, and sections already in Studio are never
 * overwritten.
 */
export async function bringBookOneIntoStudio(onProgress?: (progress: BookImportProgress) => void): Promise<string> {
  const manifest = await fetchBookOneBaseEdition();
  let project = findBookOneProject(await fetchPublicationProjects());
  project ??= await createPublicationProject({
    title: manifest.project.title,
    slug: DOT_BOOK_ONE_SLUG,
    type: "book",
    visibility: "private",
    meta: projectMeta(manifest),
  });

  const existing = await fetchPublicationSections(project.id);
  const total = manifest.sections.length;
  for (const [index, section] of manifest.sections.entries()) {
    onProgress?.({ done: index, total, title: section.title });
    const current = existing.find(item => item.meta?.slug === section.slug);
    if (current?.body_ref) continue;
    const target = current ?? await createPublicationSection(project.id, {
      title: section.title,
      order: section.order,
      meta: {
        slug: section.slug,
        kind: section.kind,
        number: section.number,
        subtitle: section.subtitle,
        part: section.part,
        word_count: section.word_count,
        core_word_count: section.core_word_count,
        depth_passages: section.depth_passages,
        reading_time_minutes: section.reading_time_minutes,
        complete_reading_time_minutes: section.complete_reading_time_minutes,
        related_concepts: section.related_concepts,
      },
    });
    await setPublicationSectionBody(target.id, await fetchDotBookOneSection(section));
  }
  onProgress?.({ done: total, total, title: "" });
  return project.id;
}

/** A Studio section the loaded manuscript does not have. It stays stored and is left out of releases. */
export const isSetAside = (section: Pick<PublicationSectionRead, "status">) => section.status === WITHDRAWN_SECTION;

/** True once this manuscript is in Studio. Loading it again would replace the author's edits. */
export const followsManuscript = (
  project: Pick<PublicationProjectRead, "meta"> | undefined,
  manuscript: Pick<BookOneManuscript, "id">,
) => project?.meta?.manuscript?.id === manuscript.id;

export interface ManuscriptLoadPlan {
  /** Sections already in Studio whose text the manuscript replaces. */
  replace: number;
  /** Sections the manuscript adds. */
  add: number;
  /** Sections in Studio that the manuscript does not have. */
  setAside: number;
}

/** What loading a manuscript would change, stated before anything is changed. */
export function planManuscriptLoad(
  manuscript: Pick<BookOneManuscript, "sections">,
  sections: Pick<PublicationSectionRead, "meta" | "status">[],
): ManuscriptLoadPlan {
  const held = new Set(sections.map(section => section.meta?.slug));
  const wanted = new Set<string | undefined>(manuscript.sections.map(section => section.slug));
  return {
    replace: manuscript.sections.filter(section => held.has(section.slug)).length,
    add: manuscript.sections.filter(section => !held.has(section.slug)).length,
    setAside: sections.filter(section => !wanted.has(section.meta?.slug) && !isSetAside(section)).length,
  };
}

const SET_ASIDE_ORDER = 1000;
const SET_ASIDE_BODY = "This section is not part of this edition.";

/**
 * Load the repository's manuscript into Studio (ADR-0073). Every section of the
 * manuscript becomes the section's current text; text already in Studio stays
 * stored as an earlier revision. Sections the manuscript does not have are set
 * aside, not deleted. Safe to repeat until it completes; refused afterwards,
 * because by then the text in Studio is the author's own line edit.
 */
export async function loadManuscriptIntoStudio(
  manuscript: BookOneManuscript,
  onProgress?: (progress: BookImportProgress) => void,
): Promise<string> {
  let project = findBookOneProject(await fetchPublicationProjects());
  if (followsManuscript(project, manuscript)) {
    throw new Error("This manuscript is already in Studio. Loading it again would replace your edits.");
  }
  if (!project) {
    const shipped = await fetchBookOneBaseEdition();
    project = await createPublicationProject({
      title: shipped.project.title,
      slug: DOT_BOOK_ONE_SLUG,
      type: "book",
      visibility: "private",
      meta: projectMeta(shipped),
    });
  }

  const existing = await fetchPublicationSections(project.id);
  const total = manuscript.sections.length;
  for (const [index, section] of manuscript.sections.entries()) {
    onProgress?.({ done: index, total, title: section.title });
    const meta = {
      slug: section.slug,
      kind: section.kind,
      number: section.number,
      subtitle: section.subtitle,
      part: section.part,
      word_count: section.word_count,
      // The manuscript folds nothing, so the core is the whole section.
      core_word_count: section.word_count,
      depth_passages: 0,
      reading_time_minutes: section.reading_time_minutes,
      complete_reading_time_minutes: section.reading_time_minutes,
      related_concepts: section.related_concepts,
    };
    const current = existing.find(item => item.meta?.slug === section.slug);
    const target = current
      ? await updatePublicationSection(current.id, { title: section.title, order: index, status: "draft", meta: { ...(current.meta ?? {}), ...meta } })
      : await createPublicationSection(project.id, { title: section.title, order: index, meta });
    await setPublicationSectionBody(target.id, await fetchBookOneManuscriptSection(section));
  }

  const wanted = new Set<string | undefined>(manuscript.sections.map(section => section.slug));
  for (const [index, section] of existing.filter(item => !wanted.has(item.meta?.slug)).entries()) {
    // A release needs a body in every section, including the ones it leaves out.
    if (!section.body_ref) await setPublicationSectionBody(section.id, SET_ASIDE_BODY);
    await updatePublicationSection(section.id, { status: WITHDRAWN_SECTION, order: SET_ASIDE_ORDER + index });
  }

  // Written last: an interrupted load is not marked as done, so it can be repeated.
  await updatePublicationProject(project.id, {
    meta: {
      ...(project.meta ?? {}),
      // The manuscript is the shipped edition, so releases from here number after it.
      base_edition: manuscript.edition,
      label: manuscript.label,
      extent: manuscript.extent,
      reader_contract: manuscript.reader_contract,
      illustrated: (manuscript.figures?.length ?? 0) > 0,
      manuscript: { id: manuscript.id, edition: manuscript.edition, loaded_at: new Date().toISOString() },
    },
  });
  onProgress?.({ done: total, total, title: "" });
  return project.id;
}
