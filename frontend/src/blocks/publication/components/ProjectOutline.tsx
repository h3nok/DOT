import { useState } from "react";
import { FilePlus2, Loader2 } from "lucide-react";
import { 
  type PublicationProjectRead, 
  type PublicationSectionRead, 
  createPublicationSection 
} from "../../../services/OrchestratorPublicationService";
import { WITHDRAWN_SECTION } from "../../../content/publications/bookLiveEdition.js";
import { AmmButton } from "../../amm/AmmControls";

interface ProjectOutlineProps {
  project: PublicationProjectRead;
  sections: PublicationSectionRead[];
  activeSectionId: string | null;
  onSelectSection: (sectionId: string) => void;
  onRefresh: () => void;
}

export function ProjectOutline({ project, sections, activeSectionId, onSelectSection, onRefresh }: ProjectOutlineProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreateSection = async () => {
    try {
      setIsCreating(true);
      setError(null);
      const newSection = await createPublicationSection(project.id, {
        title: "Untitled Section",
        order: sections.length,
      });
      await onRefresh();
      onSelectSection(newSection.id);
    } catch (reason: unknown) {
      setError(reason instanceof Error ? reason.message : "The section could not be created.");
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <aside className="appearance-ui-panel publication-studio__panel flex h-full flex-col">
      <div className="border-b border-[color:var(--public-rule)] px-4 py-3">
        <p className="font-mono dot-micro uppercase text-muted-foreground">Manuscript</p>
        <h2 className="mt-1 truncate font-serif text-sm font-semibold">{project.title}</h2>
      </div>
      <div className="flex-1 overflow-y-auto py-2">
        {sections.length === 0 ? (
          <div className="p-4 text-center text-sm text-muted-foreground">
            No sections yet.
          </div>
        ) : (
          <ol>
            {sections.map((section, index) => (
              <li key={section.id}>
                {section.status === WITHDRAWN_SECTION
                  ? sections[index - 1]?.status !== WITHDRAWN_SECTION && (
                    <p className="px-4 pb-1 pt-4 font-mono dot-micro uppercase text-muted-foreground">Not in this edition</p>
                  )
                  : section.meta?.part && section.meta.part !== sections[index - 1]?.meta?.part && (
                    <p className="px-4 pb-1 pt-4 font-mono dot-micro uppercase text-muted-foreground">{section.meta.part}</p>
                  )}
                <button
                  type="button"
                  onClick={() => onSelectSection(section.id)}
                  className={`group grid w-full grid-cols-[1.5rem_minmax(0,1fr)_0.5rem] items-center gap-2 border-l-2 px-3 py-3 text-left text-sm transition-colors ${
                    activeSectionId === section.id
                      ? "border-[color:var(--organism-accent-strong)] bg-foreground/[0.04] text-foreground"
                      : "border-transparent text-muted-foreground hover:bg-foreground/[0.03] hover:text-foreground"
                  }`}
                >
                  <span className="pt-0.5 font-mono opacity-60" title={section.meta?.kind ?? undefined}>
                    {section.meta?.kind && section.meta.kind !== "chapter" ? section.meta.kind.charAt(0).toUpperCase() : String(section.meta?.number ?? index + 1).padStart(2, "0")}
                  </span>
                  <span className="min-w-0 truncate font-serif text-sm font-medium">{section.title}</span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full transition-colors ${
                      activeSectionId === section.id
                        ? "bg-[color:var(--organism-accent-strong)]"
                        : "bg-border group-hover:bg-muted-foreground/50"
                    }`}
                    aria-hidden="true"
                  />
                </button>
              </li>
            ))}
          </ol>
        )}
      </div>
      <div className="border-t border-[color:var(--public-rule)] p-3">
        {error && (
          <p className="mb-3 text-xs leading-relaxed text-destructive" role="alert">
            {error}
          </p>
        )}
        <AmmButton
          variant="secondary"
          className="outline-new-section"
          onClick={handleCreateSection}
          disabled={isCreating}
          icon={isCreating ? <Loader2 className="animate-spin" /> : <FilePlus2 />}
          label="New section"
        />
      </div>
    </aside>
  );
}
