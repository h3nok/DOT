import { type EditorState, type Extension, StateEffect, StateField } from "@codemirror/state";
import { EditorView, repositionTooltips, showTooltip, type Tooltip } from "@codemirror/view";

import { EDITORIAL_FORMS, WRITING_CALLOUTS } from "../../../attention-os/reader/editorialGrammar";
import type { MarkdownEdit } from "./markdownEditing";
import { calloutAt, canHold, isHeldLineAt, keyLineAt, toggleCallout, toggleHeldLine, toggleKeyLine } from "./manuscriptMarks";

/*
 * Select words with the pointer and the marks appear beside them, each one set the way it will
 * look on the page. The toolbar above the manuscript offers the same marks to the keyboard, so
 * nothing here is the only way to do something.
 */

export type MarkEdit = (source: string, start: number, end: number) => MarkdownEdit;

interface PaletteOptions {
  apply: (view: EditorView, edit: MarkEdit) => void;
}

function button(label: string, className: string, pressed: boolean, run: () => void, title = ""): HTMLButtonElement {
  const node = document.createElement("button");
  node.type = "button";
  node.className = className;
  node.textContent = label;
  node.tabIndex = -1;
  if (title) node.title = title;
  node.setAttribute("aria-pressed", String(pressed));
  // Keep the author's selection while the pointer is on the palette.
  node.addEventListener("pointerdown", (event) => event.preventDefault());
  node.addEventListener("mousedown", (event) => event.preventDefault());
  node.addEventListener("click", run);
  return node;
}

function paletteDom(view: EditorView, options: PaletteOptions): HTMLElement {
  const source = view.state.doc.toString();
  const { from, to } = view.state.selection.main;
  const root = document.createElement("div");
  root.className = "cm-mark-palette";
  root.setAttribute("role", "toolbar");
  root.setAttribute("aria-label", "Marks for the selection");
  const marks = document.createElement("div");
  marks.className = "cm-mark-palette-row";
  const callouts = document.createElement("div");
  callouts.className = "cm-mark-palette-row cm-mark-palette-callouts";
  callouts.hidden = true;

  const current = calloutAt(source, from)?.form;
  const held = isHeldLineAt(source, from);
  const large = button("Large line", "cm-palette-held", held, () => options.apply(view, toggleHeldLine), "Give the line its own space, set large");
  if (!canHold(source, from, to)) {
    large.disabled = true;
    large.title = "A line in a list or a callout keeps its place there";
  }
  const more = button("Callout", "cm-palette-callout", Boolean(current), () => {
    callouts.hidden = !callouts.hidden;
    more.setAttribute("aria-expanded", String(!callouts.hidden));
    repositionTooltips(view);
  }, "Set the whole paragraph apart");
  more.setAttribute("aria-expanded", "false");
  marks.append(
    button("Key line", "cm-palette-key", !held && Boolean(keyLineAt(source, from, to)), () => options.apply(view, toggleKeyLine), "The words to remember"),
    large,
    more,
  );
  for (const id of WRITING_CALLOUTS) {
    const form = EDITORIAL_FORMS.find((candidate) => candidate.id === id)!;
    callouts.append(button(form.label, "cm-palette-form", current === id, () => options.apply(view, (text, start, end) => toggleCallout(text, start, end, id)), form.purpose));
  }
  callouts.append(button("Quotation", "cm-palette-form", Boolean(calloutAt(source, from)) && !current, () => options.apply(view, (text, start, end) => toggleCallout(text, start, end, "quotation")), "Someone else’s words, set apart."));
  root.append(marks, callouts);
  return root;
}

/** Whether the pointer made the present selection; a selection typed with Shift has the toolbar. */
const pointed = StateField.define<boolean>({
  create: () => false,
  update: (value, transaction) => (transaction.docChanged ? false : transaction.selection ? transaction.isUserEvent("select.pointer") : value),
});

/** The pointer is still choosing the words; the palette waits until it lets go. */
const choose = StateEffect.define<boolean>();
const choosing = StateField.define<boolean>({
  create: () => false,
  update: (value, transaction) => transaction.effects.reduce((now, effect) => (effect.is(choose) ? effect.value : now), value),
});

/** Whether words chosen with the pointer are selected: the author can see them, so the editor need not keep room around them. */
export const pointedAtWords = (state: EditorState) => Boolean(state.field(pointed, false)) && !state.selection.main.empty;

function paletteFor(state: EditorState, options: PaletteOptions): Tooltip | null {
  const range = state.selection.main;
  if (!state.field(pointed) || state.field(choosing) || state.selection.ranges.length > 1 || range.empty) return null;
  const words = state.doc.sliceString(range.from, range.to).trim();
  if (!words || /\n[ \t]*\n/.test(words)) return null;
  return {
    pos: range.from,
    end: range.to,
    // A phone puts its own Copy menu above the words.
    above: !(typeof matchMedia === "function" && matchMedia("(pointer: coarse)").matches),
    create: (view) => ({ dom: paletteDom(view, options) }),
  };
}

export function manuscriptPalette(options: PaletteOptions): Extension {
  return [
    pointed,
    choosing,
    showTooltip.compute(["selection", "doc", pointed, choosing], (state) => paletteFor(state, options)),
    EditorView.domEventHandlers({
      pointerdown: (event, view) => {
        if ((event.target as Element).closest?.(".cm-mark-palette")) return false;
        view.dispatch({ effects: choose.of(true) });
        const release = () => {
          window.removeEventListener("pointerup", release);
          window.removeEventListener("pointercancel", release);
          if (view.dom.isConnected) view.dispatch({ effects: choose.of(false) });
        };
        window.addEventListener("pointerup", release);
        window.addEventListener("pointercancel", release);
        return false;
      },
    }),
  ];
}
