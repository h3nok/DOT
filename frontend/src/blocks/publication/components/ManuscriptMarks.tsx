import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { ChevronDown } from "lucide-react";
import { useEffect, useState, type RefObject } from "react";

import { EDITORIAL_FORMS, WRITING_CALLOUTS } from "../../../attention-os/reader/editorialGrammar";
import type { MarkdownManuscriptEditorHandle } from "./MarkdownManuscriptEditor";
import type { MarkEdit } from "./manuscriptPalette";
import { toggleCallout, toggleHeldLine, toggleKeyLine, type CalloutKind } from "./manuscriptMarks";
import "./manuscript-marks.css";

const callouts: readonly { id: CalloutKind; label: string; purpose: string }[] = [
  ...WRITING_CALLOUTS.map((id) => EDITORIAL_FORMS.find((form) => form.id === id)!),
  { id: "quotation", label: "Quotation", purpose: "Someone else’s words, set apart." },
];

/**
 * The marks that shape how a piece is read: a key line, a large line on its own, a callout. Each
 * button is set the way its mark looks on the page. With nothing selected, a mark takes the
 * sentence at the cursor, and a callout takes the paragraph.
 */
export function ManuscriptMarks({ editor, disabled }: { editor: RefObject<MarkdownManuscriptEditorHandle | null>; disabled?: boolean }) {
  const [note, setNote] = useState("");
  // The note answers one press; it goes when the author does anything else.
  useEffect(() => {
    if (!note) return;
    const clear = () => setNote("");
    document.addEventListener("input", clear, { once: true });
    document.addEventListener("pointerdown", clear, { once: true });
    return () => {
      document.removeEventListener("input", clear);
      document.removeEventListener("pointerdown", clear);
    };
  }, [note]);
  const apply = (edit: MarkEdit, refused: string) => setNote(editor.current?.applyMark(edit) === false ? refused : "");
  return (
    <div className="manuscript-marks" role="group" aria-label="Marks">
      <button type="button" className="manuscript-mark" data-mark="key" disabled={disabled} title="Mark the words to remember: the selection, or the sentence at the cursor (Ctrl or ⌘ + Shift + E)" onClick={() => apply(toggleKeyLine, "A key line goes in the text. Put the cursor in a sentence.")}>Key line</button>
      <button type="button" className="manuscript-mark" data-mark="held" disabled={disabled} title="Give the line its own space, set large" onClick={() => apply(toggleHeldLine, "A large line needs a paragraph of its own, outside a list, heading or callout.")}>Large line</button>
      <DropdownMenu.Root>
        <DropdownMenu.Trigger asChild>
          <button type="button" className="manuscript-mark" data-mark="callout" disabled={disabled}>Callout<ChevronDown aria-hidden="true" /></button>
        </DropdownMenu.Trigger>
        <DropdownMenu.Portal>
          <DropdownMenu.Content className="studio-scope manuscript-callout-menu" sideOffset={6} align="start" collisionPadding={12} onCloseAutoFocus={(event) => { event.preventDefault(); editor.current?.focus(); }}>
            {callouts.map((callout) => (
              <DropdownMenu.Item key={callout.id} className="manuscript-callout-item" onSelect={() => apply((source, start, end) => toggleCallout(source, start, end, callout.id), callout.id === "said-and-done" ? "Said and done sets plain paragraphs side by side." : "A callout sets paragraphs apart, not headings.")}>
                <span>{callout.label}</span>
                <small>{callout.purpose}</small>
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      <p className="manuscript-marks-note" role="status">{note}</p>
    </div>
  );
}
