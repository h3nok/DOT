import library from "../../../content/amm-library.json";
import { essayRoute } from "../../../content/essays/essays";
import { writingRoute, type ReleasedWriting } from "../../../services/OrchestratorWritingService";

export const managedEssay = (slug: string) => library.find(item => item.slug === slug);
export const isManagedChapter = (slug?: string) => !!slug && !!managedEssay(slug)?.partLabel;
export const replacesEssay = (entry: ReleasedWriting, slug: string) => !!managedEssay(slug) && entry.work_slug === slug;
export const publicationRoute = (entry: Pick<ReleasedWriting, "work_id" | "work_slug" | "address">) => (
  managedEssay(entry.work_slug) ? essayRoute(entry.work_slug) : writingRoute(entry.address ?? entry.work_id)
);
