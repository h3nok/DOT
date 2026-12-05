import {
  DOT_BOOK_ONE_SLUG,
  fetchDotBookOneSection,
  fetchSealedBookOneManifest,
  type DotBookOneManifest,
} from "../../../content/publications/dotBookOne";
import {
  createPublicationProject,
  createPublicationSection,
  fetchPublicationProjects,
  fetchPublicationSections,
  setPublicationSectionBody,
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
  };
}

/**
 * Open the sealed edition as Book One's Studio manuscript. Safe to repeat:
 * an interrupted import resumes, and sections already in Studio are never
 * overwritten.
 */
export async function bringBookOneIntoStudio(onProgress?: (progress: BookImportProgress) => void): Promise<string> {
  const manifest = await fetchSealedBookOneManifest();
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
