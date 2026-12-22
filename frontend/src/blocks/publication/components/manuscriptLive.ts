import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { type EditorState, type Extension, type Range, StateEffect } from "@codemirror/state";
import { Decoration, type DecorationSet, EditorView, ViewPlugin, type ViewUpdate } from "@codemirror/view";

import { calloutLabel } from "../../../attention-os/reader/editorialGrammar";
import { keyLineRanges } from "../../../attention-os/reader/keyLines";
import { manuscriptTree, type ManuscriptNode } from "../../../attention-os/reader/manuscriptTree";

/*
 * The manuscript as a page. Key lines, large lines, callouts, headings, bold and italic look the
 * way a reader will meet them, and the Markdown that makes them shows only on the mark the author
 * is working in. While the pointer is down nothing appears or goes, so the words never move under
 * it. The text itself is never changed: copying, saving, searching and undo see the same Markdown.
 */

const hide = Decoration.replace({});
const keyLine = Decoration.mark({ class: "cm-key-line" });
const syntax = Decoration.mark({ class: "cm-mark-syntax" });
const line = (name: string) => Decoration.line({ class: name });
const LINES = {
  held: line("cm-held-line"),
  callout: line("cm-callout"),
  label: line("cm-callout cm-callout-label"),
  quote: line("cm-quote"),
  h2: line("cm-heading cm-heading-2"),
  h3: line("cm-heading cm-heading-3"),
};
/** The Markdown marks a page would not show; the words they set are styled by the theme. */
const HIDDEN = new Set(["EmphasisMark", "HeaderMark", "QuoteMark", "StrikethroughMark"]);

/** The formulas in a text: an underscore there is a subscript, whatever the editor's own parser takes it for. */
function formulas(text: string): { from: number; to: number }[] {
  if (!text.includes("$")) return [];
  const found: { from: number; to: number }[] = [];
  const visit = (node: ManuscriptNode) => {
    if (node.type === "math" || node.type === "inlineMath") found.push({ from: node.position?.start.offset ?? 0, to: node.position?.end.offset ?? 0 });
    else node.children?.forEach(visit);
  };
  visit(manuscriptTree(text));
  return found;
}

/** Whether the selection touches a stretch of text, ends included. */
function touching(state: EditorState, focused: boolean): (from: number, to: number) => boolean {
  if (!focused) return () => false;
  return (from, to) => state.selection.ranges.some((range) => from <= range.to && to >= range.from);
}

function decorate(view: EditorView, marks: boolean): DecorationSet {
  const { state } = view;
  const working = touching(state, view.hasFocus);
  const found: Range<Decoration>[] = [];
  const lined = new Set<number>();
  const setLine = (at: number, decoration: Decoration) => {
    if (lined.has(at)) return;
    lined.add(at);
    found.push(decoration.range(at));
  };

  // Marks are read from the whole text, because one can begin above the visible lines.
  const text = state.doc.toString();
  const visible = (from: number, to: number) => view.visibleRanges.some((range) => from <= range.to && to >= range.from);
  for (const mark of marks ? keyLineRanges(text) : []) {
    if (!visible(mark.from, mark.to)) continue;
    found.push(keyLine.range(mark.from + 2, mark.to - 2));
    if (mark.held) {
      const last = state.doc.lineAt(mark.to).number;
      for (let number = state.doc.lineAt(mark.from).number; number <= last; number += 1) setLine(state.doc.line(number).from, LINES.held);
    }
    const fence = working(mark.from, mark.to) ? syntax : hide;
    found.push(fence.range(mark.from, mark.from + 2), fence.range(mark.to - 2, mark.to));
  }

  const maths = formulas(text);
  const tree = ensureSyntaxTree(state, view.viewport.to, 50) ?? syntaxTree(state);
  for (const { from, to } of view.visibleRanges) {
    tree.iterate({
      from, to,
      enter: (node) => {
        if (node.name === "FencedCode" || node.name === "CodeBlock") return false;
        if (node.name === "ATXHeading2" || node.name === "ATXHeading1") setLine(state.doc.lineAt(node.from).from, LINES.h2);
        if (node.name === "ATXHeading3") setLine(state.doc.lineAt(node.from).from, LINES.h3);
        if (node.name === "Blockquote") {
          const first = state.doc.lineAt(node.from).number;
          const last = state.doc.lineAt(node.to).number;
          const form = marks && calloutLabel(state.doc.sliceString(node.from, node.to).replace(/^>[ \t]?/gm, ""));
          for (let number = first; number <= last; number += 1) {
            setLine(state.doc.line(number).from, !form ? LINES.quote : number === first ? LINES.label : LINES.callout);
          }
        }
        if (!HIDDEN.has(node.name) || node.from === node.to) return;
        if (maths.some((formula) => node.from >= formula.from && node.to <= formula.to)) return;
        const own = node.name === "EmphasisMark" || node.name === "StrikethroughMark" ? node.node.parent : null;
        const at = own ?? state.doc.lineAt(node.from);
        if (working(at.from, at.to)) { found.push(syntax.range(node.from, node.to)); return; }
        // A heading's or quote's marker goes with the space after it.
        const spaced = node.name === "HeaderMark" || node.name === "QuoteMark";
        const end = spaced && /[ \t]/.test(state.doc.sliceString(node.to, node.to + 1)) ? node.to + 1 : node.to;
        found.push(hide.range(node.from, end));
      },
    });
  }
  return Decoration.set(found, true);
}

/** The pointer has let go, or typing has paused: show the page as it now stands. */
const settled = StateEffect.define<null>();
/** Past this many characters, reading the marks again on every key would be felt in the fingers. */
const LONG = 20_000;
const PAUSE = 150;

/** `marks` is whether the page this text belongs to shows key lines and callouts. */
export const manuscriptLive = (marks: boolean): Extension => ViewPlugin.fromClass(class {
  decorations: DecorationSet;
  still = false;
  pause = 0;
  constructor(view: EditorView) { this.decorations = decorate(view, marks); }
  update(update: ViewUpdate) {
    const typed = update.docChanged && update.transactions.every((transaction) => !transaction.docChanged || transaction.isUserEvent("input.type") || transaction.isUserEvent("delete"));
    if (typed && update.state.doc.length > LONG) {
      // The marks move with the words; they are read again when the author pauses.
      this.decorations = this.decorations.map(update.changes);
      window.clearTimeout(this.pause);
      this.pause = window.setTimeout(() => update.view.dispatch({ effects: settled.of(null) }), PAUSE);
      return;
    }
    const release = update.transactions.some((transaction) => transaction.effects.some((effect) => effect.is(settled)));
    if (this.still && !release && !update.docChanged) return;
    if (release || update.docChanged || update.selectionSet || update.viewportChanged || update.focusChanged || syntaxTree(update.startState) !== syntaxTree(update.state)) {
      this.decorations = decorate(update.view, marks);
    }
  }
  destroy() { window.clearTimeout(this.pause); }
}, {
  decorations: (plugin) => plugin.decorations,
  eventHandlers: {
    pointerdown(event, view) {
      if (event.pointerType === "touch") return;
      this.still = true;
      const release = () => {
        window.removeEventListener("pointerup", release);
        window.removeEventListener("pointercancel", release);
        this.still = false;
        if (view.dom.isConnected) view.dispatch({ effects: settled.of(null) });
      };
      window.addEventListener("pointerup", release);
      window.addEventListener("pointercancel", release);
    },
  },
});
