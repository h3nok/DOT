import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * One action primitive (ADR-0072). Something a reader presses to do or to go somewhere is a
 * DotButton or a DotIconButton, coloured only by --house-*. A page that draws its own is how
 * a dozen buttons grew here before; this keeps the thirteenth out.
 */

const SRC = join(process.cwd(), "src");

/**
 * Files that still hold a plain <button>, and why. A control that chooses, folds or plays is not an
 * action and keeps its own shape. This is a ratchet: delete entries as they go, and add one only for
 * a control that is not an action.
 */
const PLAIN_BUTTONS: Record<string, string> = {
  // Choices, folds, toolbars and marks in the text
  "attention-os/explainer/Artwork.tsx": "opens a picture by the picture",
  "attention-os/reader/BookMarkdown.tsx": "terms and references inside a sentence",
  "attention-os/reader/EvidenceChart.tsx": "chooses a bar",
  "attention-os/reading/KeyLines.tsx": "unfolds a line of the text",
  "attention-os/reading/Recall.tsx": "a line of the text",
  "attention-os/share/PassageSharing.tsx": "toolbar over a selection",
  "attention-os/share/ShareActions.tsx": "a place in a list of places",
  "attention-os/shelf/SaveToShelf.tsx": "switch: kept on this device, or not",
  "blocks/amm/AmmControls.tsx": "choice group",
  "blocks/core/home/HeroAsk.tsx": "controls inside the question field",
  "blocks/publication/BookCitation.tsx": "chooses a format",
  "blocks/publication/BookDiagram.tsx": "plays a diagram",
  "blocks/publication/PageCopyStudio.tsx": "filter",
  "blocks/publication/WorkCitation.tsx": "chooses a format",
  "blocks/publication/components/EditorialToolbar.tsx": "editor toolbar",
  "blocks/publication/components/ManuscriptMarks.tsx": "editor toolbar",
  "blocks/publication/components/ProjectOutline.tsx": "outline entry",
  "blocks/publication/components/ReleasePanel.tsx": "panel tool",
  "blocks/publication/components/SectionEditor.tsx": "view choice",
  "blocks/publication/pages/DotPageStudio.tsx": "page choice",
  "blocks/publication/pages/PageFieldEditor.tsx": "editor toolbar",
  "blocks/publication/writer/InsertManuscriptFile.tsx": "editor toolbar",
  "blocks/publication/writer/WriterPanels.tsx": "filter and line list",
  "blocks/publication/writer/WriterTools.tsx": "editor toolbar",
  "content/editable/EditModeToggle.tsx": "switch",
  "content/editable/Editable.tsx": "edits a phrase in place",
  "dot/SupportChoices.tsx": "chooses an amount",
  "organism/AppearanceControl.tsx": "reading choices",
  "shared/DotControls.tsx": "switch",
  "shared/SiteNav.tsx": "the site's menu mark",
  // Players
  "attention-os/cinema/CinemaPlayer.tsx": "player",
  "attention-os/cinema/TheaterModal.tsx": "player: opens the film, and closes it",
  "blocks/films/CinemaScreeningPage.tsx": "player: a chapter, a line of the transcript",
  "blocks/films/ConceptTourPlayer.tsx": "player",
  "blocks/films/DrawnFilmPlayer.tsx": "player",
  // Overlays that close by a press beside the panel, and lists of saved things
  "blocks/publication/BookOnePage.tsx": "backdrop, coda entry",
  "blocks/publication/PublicationReaderPage.tsx": "backdrop",
  "dot/TwinSurface.tsx": "conversation",
  "dot/TwinFeedback.tsx": "conversation",
  "dot/AgentWorkspace.tsx": "conversation",
  "blocks/knowledge/OrchestratorNodeTools.tsx": "owner tools",
  "organism/OrganismHud.tsx": "development only",
  // Actions still to move
  "blocks/amm/AmmStudioPage.tsx": "to move",
  "blocks/core/home/HomePage.tsx": "to move: sign-in inside the colophon",
  "blocks/people/PeoplePage.tsx": "to move",
  "blocks/publication/WritingStudioPage.tsx": "to move",
  "blocks/publication/components/WritingDistribution.tsx": "to move",
  "dot/DirectSupportSurface.tsx": "to move",
  "dot/SignIn.tsx": "to move",
  "dot/SupportSurface.tsx": "to move",
};

/** Colours an action wears, named in tokens.css. These files repeat them until their buttons move over; sign-in is mid-change. */
const HOUSE = /#(?:285c4b|1e483a|316f5b|8e2e24|74241c|9d3529)\b/i;
const HOUSE_COPIES = ["dot/DirectSupportSurface.tsx", "dot/SignIn.tsx", "dot/SupportSurface.tsx"];

function sources(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) sources(full, out);
    else if (/\.(?:css|tsx)$/.test(entry) && !/\.test\.tsx$/.test(entry)) out.push(full);
  }
  return out;
}

const files = sources(SRC).map((file) => ({ name: relative(SRC, file).split(sep).join("/"), text: readFileSync(file, "utf8") }));

describe("One action primitive", () => {
  it("draws every action; a plain button is a choice, a fold or a player", () => {
    const plain = files.filter(({ name, text }) => name !== "shared/DotButton.tsx" && /<button\b/.test(text)).map(({ name }) => name);
    expect(plain.filter((name) => !(name in PLAIN_BUTTONS))).toEqual([]);
    expect(Object.keys(PLAIN_BUTTONS).filter((name) => !plain.includes(name)), "moved: delete these entries").toEqual([]);
  });

  it("takes an action's colours from the house tokens alone", () => {
    const copies = files.filter(({ name, text }) => name !== "shared/design-system/tokens.css" && HOUSE.test(text)).map(({ name }) => name);
    expect(copies.filter((name) => !HOUSE_COPIES.includes(name))).toEqual([]);
  });

  it("moves only for the reader, and only on the shared clock, without underline bars", () => {
    const css = files.find(({ name }) => name === "shared/dot-button.css")!.text;
    const moving = css.slice(css.indexOf("@media (prefers-reduced-motion: no-preference)"), css.indexOf("@keyframes"));
    expect(css.replace(moving, "")).not.toMatch(/(?:transition|animation)\s*:/);
    expect(moving.match(/html:not\(\[data-motion="still"\]\)/g)?.length).toBe(moving.match(/(?:transition|animation|scale)\s*:/g)?.length);
    expect(moving).not.toMatch(/\b\d*\.?\d+m?s\b|infinite/);
    expect(css).not.toMatch(/text-decoration:\s*underline/);
    expect(css).not.toMatch(/\.dot-button(?:\[[^\]]+\])?::(?:before|after)/);
  });
});
